import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { createApiRateLimiter } from '../middleware/rateLimiter.js';
import { createRequestLogger } from '../middleware/requestLogger.js';
import {
  Booking,
  Folio,
  Notification,
  Payment,
  PaymentWebhookEvent,
  Role,
  User,
} from '../models/index.js';
import { emailAdapter } from '../modules/notifications/adapters/email.adapter.js';
import { smsAdapter } from '../modules/notifications/adapters/sms.adapter.js';
import { createNotification } from '../modules/notifications/notification.service.js';
import { seedPermissions } from './seedPermissions.js';
import { seedPlans } from './seedPlans.js';
import { seedRoles } from './seedRoles.js';
import { seedSuperAdmin } from './seedSuperAdmin.js';

async function api(
  baseUrl,
  route,
  { method = 'GET', token = null, headers = {}, body = null, rawBody = null } = {}
) {
  const reqHeaders = { ...headers };
  if (token) reqHeaders.Authorization = `Bearer ${token}`;
  let payloadBody;
  if (rawBody !== null) {
    reqHeaders['Content-Type'] = reqHeaders['Content-Type'] || 'application/json';
    payloadBody = rawBody;
  } else if (body !== null) {
    reqHeaders['Content-Type'] = 'application/json';
    payloadBody = JSON.stringify(body);
  }

  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers: reqHeaders,
    body: payloadBody,
  });

  const text = await res.text();
  let json = {};
  try {
    json = JSON.parse(text);
  } catch {
    json = {};
  }
  return { status: res.status, headers: res.headers, text, json };
}

function signWebhook(rawBody, secret) {
  return crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
}

async function runPhaseJTests() {
  await connectDatabase();

  const dbName = mongoose.connection.name;
  if (!dbName.includes('test')) {
    throw new Error(`Refusing to wipe non-test database '${dbName}'. Use a *_test database.`);
  }
  await mongoose.connection.dropDatabase();

  await seedPermissions();
  await seedRoles();
  await seedPlans();
  await seedSuperAdmin();

  const capturedLogs = [];
  const logSink = {
    log: (line) => capturedLogs.push(line),
    warn: (line) => capturedLogs.push(line),
    error: (line) => capturedLogs.push(line),
  };

  const app = createApp({
    allowedOrigins: ['http://admin.hotel.local', 'http://booking.hotel.local'],
    requestLoggerMiddleware: createRequestLogger({ sink: logSink, emitAccessLogs: true }),
  });

  const server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const roles = await Role.find({ isSystemRole: true }).lean();
  const roleMap = new Map(roles.map((r) => [r.code, r._id.toString()]));

  const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET || 'phase_j_test_webhook_secret_key_32bytes';
  process.env.PAYMENT_WEBHOOK_SECRET = webhookSecret;

  const results = [];
  const testCase = (name, fn) => ({ name, fn });

  let superAdminToken;
  let tenant1Id;
  let tenant2Id;
  let owner1Token;
  let owner2Token;
  let bmAToken;
  let recepToken;
  let branchAId;
  let branchBId;
  let branch2Id;
  let roomA1Id;
  let roomA2Id;
  let roomB1Id;
  let booking1Id;
  let booking2Id;
  let webhookTxnId;

  const suite = [
    testCase('Setup: Tenants, Branches, Staff Roles, Rooms & Bookings', async () => {
      const saLogin = await api(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: env.SUPER_ADMIN_EMAIL, password: env.SUPER_ADMIN_PASSWORD },
      });
      assert.equal(saLogin.status, 200);
      superAdminToken = saLogin.json.data.accessToken;

      const plansRes = await api(baseUrl, '/api/plans', { token: superAdminToken });
      const enterprisePlanId = plansRes.json.data.plans.find((p) => p.planName === 'Enterprise')._id;

      const t1 = await api(baseUrl, '/api/tenants/onboard', {
        method: 'POST',
        token: superAdminToken,
        body: {
          name: 'Phase J Hospitality',
          code: 'PHJ_T1',
          planId: enterprisePlanId,
          owner: { name: 'Owner J1', email: 'owner1@phasej.test', password: 'Password@123' },
        },
      });
      assert.equal(t1.status, 201);
      tenant1Id = t1.json.data.tenant._id;

      const t2 = await api(baseUrl, '/api/tenants/onboard', {
        method: 'POST',
        token: superAdminToken,
        body: {
          name: 'Other Hospitality',
          code: 'PHJ_T2',
          planId: enterprisePlanId,
          owner: { name: 'Owner J2', email: 'owner2@phasej.test', password: 'Password@123' },
        },
      });
      assert.equal(t2.status, 201);
      tenant2Id = t2.json.data.tenant._id;

      owner1Token = (
        await api(baseUrl, '/api/auth/login', {
          method: 'POST',
          body: { email: 'owner1@phasej.test', password: 'Password@123' },
        })
      ).json.data.accessToken;

      owner2Token = (
        await api(baseUrl, '/api/auth/login', {
          method: 'POST',
          body: { email: 'owner2@phasej.test', password: 'Password@123' },
        })
      ).json.data.accessToken;

      branchAId = (
        await api(baseUrl, '/api/branches', {
          method: 'POST',
          token: owner1Token,
          body: { name: 'Branch Alpha', code: 'JALP', city: 'Jaipur' },
        })
      ).json.data.branch._id;

      branchBId = (
        await api(baseUrl, '/api/branches', {
          method: 'POST',
          token: owner1Token,
          body: { name: 'Branch Beta', code: 'JBET', city: 'Udaipur' },
        })
      ).json.data.branch._id;

      branch2Id = (
        await api(baseUrl, '/api/branches', {
          method: 'POST',
          token: owner2Token,
          body: { name: 'Tenant 2 Branch', code: 'JT2', city: 'Delhi' },
        })
      ).json.data.branch._id;

      // Publish Branch A
      await api(baseUrl, '/api/hotel-profile', {
        method: 'PUT',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: {
          hotelName: 'Phase J Grand Alpha',
          slug: 'phase-j-grand-alpha',
          email: 'alpha@phasej.test',
          phone: '9876500100',
          address: '100 Heritage Blvd',
          city: 'Jaipur',
          isPublished: true,
        },
      });

      // Branch Manager for Branch A only & Receptionist (no reports.export permission)
      await api(baseUrl, '/api/staff', {
        method: 'POST',
        token: owner1Token,
        body: {
          name: 'BM Alpha',
          email: 'bma@phasej.test',
          password: 'Password@123',
          roleId: roleMap.get('BRANCH_MANAGER'),
          branchIds: [branchAId],
        },
      });
      bmAToken = (
        await api(baseUrl, '/api/auth/login', {
          method: 'POST',
          body: { email: 'bma@phasej.test', password: 'Password@123' },
        })
      ).json.data.accessToken;

      await api(baseUrl, '/api/staff', {
        method: 'POST',
        token: owner1Token,
        body: {
          name: 'Receptionist Alpha',
          email: 'recep@phasej.test',
          password: 'Password@123',
          roleId: roleMap.get('RECEPTIONIST'),
          branchIds: [branchAId],
        },
      });
      recepToken = (
        await api(baseUrl, '/api/auth/login', {
          method: 'POST',
          body: { email: 'recep@phasej.test', password: 'Password@123' },
        })
      ).json.data.accessToken;

      const catA = (
        await api(baseUrl, '/api/room-categories', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchAId },
          body: { name: 'Deluxe King', basePrice: 2000, maxOccupancy: 2 },
        })
      ).json.data.category._id;

      roomA1Id = (
        await api(baseUrl, '/api/rooms', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchAId },
          body: { categoryId: catA, roomNumber: '101', floor: '1' },
        })
      ).json.data.room._id;

      roomA2Id = (
        await api(baseUrl, '/api/rooms', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchAId },
          body: { categoryId: catA, roomNumber: '102', floor: '1' },
        })
      ).json.data.room._id;

      const catB = (
        await api(baseUrl, '/api/room-categories', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchBId },
          body: { name: 'Beta Standard', basePrice: 1500, maxOccupancy: 2 },
        })
      ).json.data.category._id;
      roomB1Id = (
        await api(baseUrl, '/api/rooms', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchBId },
          body: { categoryId: catB, roomNumber: 'B1', floor: '1' },
        })
      ).json.data.room._id;

      // Booking 1 in Branch A (total = 2000 + 12% GST = 2240) with CSV formula injection payload in guest name!
      const bk1 = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: {
          checkIn: '2027-04-01',
          checkOut: '2027-04-02',
          roomIds: [roomA1Id],
          guest: {
            name: '=CMD("calc")',
            email: 'guestA@phasej.test',
            phone: '9811111111',
          },
        },
      });
      assert.equal(bk1.status, 201);
      booking1Id = bk1.json.data.booking._id;
      assert.equal(bk1.json.data.booking.totalAmount, 2240);

      // Booking 2 in Branch B (for branch isolation verification in CSV exports)
      const bk2 = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchBId },
        body: {
          checkIn: '2027-05-01',
          checkOut: '2027-05-02',
          roomIds: [roomB1Id],
          guest: {
            name: '+SUM(1,2) Guest',
            email: 'guestB@phasej.test',
            phone: '9822222222',
          },
        },
      });
      assert.equal(bk2.status, 201);
      booking2Id = bk2.json.data.booking._id;
    }),

    testCase('J2: Email & SMS mock adapters, delivery tracking, error resilience & duplicate suppression', async () => {
      // Booking 1 creation already dispatched in-app + email + SMS notifications
      const notif = await Notification.findOne({ entityId: booking1Id, eventType: 'NEW_BOOKING' }).lean();
      assert.ok(notif);
      assert.equal(notif.deliveries.some((d) => d.channel === 'IN_APP' && d.status === 'SENT'), true);
      assert.equal(notif.deliveries.some((d) => d.channel === 'EMAIL' && d.status === 'SENT'), true);
      assert.equal(notif.deliveries.some((d) => d.channel === 'SMS' && d.status === 'SENT'), true);

      const emailOutboxCountBefore = emailAdapter.getOutbox().length;
      const smsOutboxCountBefore = smsAdapter.getOutbox().length;
      assert.ok(emailOutboxCountBefore >= 1);
      assert.ok(smsOutboxCountBefore >= 1);

      // Duplicate notification dispatch with same idempotencyKey must NOT create duplicate notifications or send duplicate emails/SMS
      const dupNotif = await createNotification({
        tenantId: tenant1Id,
        propertyId: branchAId,
        eventType: 'NEW_BOOKING',
        title: 'Retry New Booking',
        message: 'Duplicate trigger',
        entityType: 'Booking',
        entityId: booking1Id,
        idempotencyKey: `booking:${booking1Id}:created`,
        recipientEmail: 'guestA@phasej.test',
        recipientPhone: '9811111111',
      });
      assert.equal(dupNotif._id.toString(), notif._id.toString());
      assert.equal(emailAdapter.getOutbox().length, emailOutboxCountBefore);
      assert.equal(smsAdapter.getOutbox().length, smsOutboxCountBefore);

      // Simulated email/SMS provider failures must NOT throw or crash notification creation
      const errNotif = await createNotification({
        tenantId: tenant1Id,
        propertyId: branchAId,
        eventType: 'PAYMENT_CONFIRMED',
        title: 'Simulated Transport Failure Test',
        message: 'Testing failure handling',
        idempotencyKey: `test-failure-${booking1Id}`,
        recipientEmail: 'failtest@phasej.test',
        recipientPhone: '9800009999',
        simulateEmailError: true,
        simulateSmsError: true,
      });
      assert.equal(errNotif.deliveries.some((d) => d.channel === 'EMAIL' && d.status === 'FAILED'), true);
      assert.equal(errNotif.deliveries.some((d) => d.channel === 'SMS' && d.status === 'FAILED'), true);
      assert.equal(errNotif.deliveries.some((d) => d.channel === 'IN_APP' && d.status === 'SENT'), true);
    }),

    testCase('J3: Email verification token generation, validation, expiry, reuse prevention & password reset flow', async () => {
      emailAdapter.clearOutbox();

      const reg = await api(baseUrl, '/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Verify User',
          email: 'verifyuser@phasej.test',
          password: 'OldPassword@123',
          phone: '9899998888',
        },
      });
      assert.equal(reg.status, 201);
      assert.equal(reg.json.data.user.isEmailVerified, false);
      // Verify raw token is NOT exposed in response or JSON representation
      assert.equal(reg.json.data.user.emailVerificationTokenHash, undefined);

      // Token hash must be stored securely in DB, while raw token went into verification email
      const sentEmail = emailAdapter
        .getOutbox()
        .find((m) => m.to === 'verifyuser@phasej.test' && m.template === 'EMAIL_VERIFICATION');
      assert.ok(sentEmail);
      const token1 = sentEmail.data.token;
      assert.ok(token1);

      const userInDb = await User.findOne({ email: 'verifyuser@phasej.test' })
        .select('+emailVerificationTokenHash +emailVerificationExpiresAt')
        .lean();
      assert.ok(userInDb.emailVerificationTokenHash);
      assert.notEqual(userInDb.emailVerificationTokenHash, token1);

      // Resend verification issues a fresh token
      const resendRes = await api(baseUrl, '/api/auth/resend-verification', {
        method: 'POST',
        body: { email: 'verifyuser@phasej.test' },
      });
      assert.equal(resendRes.status, 200);
      const resentEmail = emailAdapter
        .getOutbox()
        .filter((m) => m.to === 'verifyuser@phasej.test' && m.template === 'EMAIL_VERIFICATION')
        .pop();
      const token2 = resentEmail.data.token;
      assert.notEqual(token2, token1);

      // Verify valid latest token succeeds
      const verifyOk = await api(baseUrl, '/api/auth/verify-email', {
        method: 'POST',
        body: { token: token2 },
      });
      assert.equal(verifyOk.status, 200);
      assert.equal(verifyOk.json.data.user.isEmailVerified, true);

      // Reusing same token must be rejected
      const verifyReuse = await api(baseUrl, '/api/auth/verify-email', {
        method: 'POST',
        body: { token: token2 },
      });
      assert.equal(verifyReuse.status, 400);

      // Expired verification token rejected
      const expiredToken = crypto.randomBytes(32).toString('hex');
      const expiredHash = crypto.createHash('sha256').update(expiredToken).digest('hex');
      await User.updateOne(
        { email: 'verifyuser@phasej.test' },
        {
          $set: {
            isEmailVerified: false,
            emailVerificationTokenHash: expiredHash,
            emailVerificationExpiresAt: new Date(Date.now() - 60000),
          },
        }
      );
      const verifyExpired = await api(baseUrl, '/api/auth/verify-email', {
        method: 'POST',
        body: { token: expiredToken },
      });
      assert.equal(verifyExpired.status, 400);

      // Forgot-password -> email delivery -> reset-password -> old token invalidated -> new password logs in
      emailAdapter.clearOutbox();
      const fpRes = await api(baseUrl, '/api/auth/forgot-password', {
        method: 'POST',
        body: { email: 'verifyuser@phasej.test' },
      });
      assert.equal(fpRes.status, 200);

      const resetMail = emailAdapter
        .getOutbox()
        .find((m) => m.to === 'verifyuser@phasej.test' && m.template === 'PASSWORD_RESET');
      assert.ok(resetMail);
      const rawResetToken = resetMail.data.token;

      const resetOk = await api(baseUrl, '/api/auth/reset-password', {
        method: 'POST',
        body: { token: rawResetToken, password: 'NewPassword@456' },
      });
      assert.equal(resetOk.status, 200);

      // Reused reset token rejected
      const resetReuse = await api(baseUrl, '/api/auth/reset-password', {
        method: 'POST',
        body: { token: rawResetToken, password: 'AnotherPassword@789' },
      });
      assert.equal(resetReuse.status, 400);

      const loginNew = await api(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'verifyuser@phasej.test', password: 'NewPassword@456' },
      });
      assert.equal(loginNew.status, 200);
    }),

    testCase('J1: Verified payment gateway webhook (success, invalid sig, idempotency, mismatch, failed & refund)', async () => {
      // 1. Invalid signature -> 401
      const badPayload = JSON.stringify({
        eventId: 'evt-bad-sig-1',
        eventType: 'PAYMENT_SUCCEEDED',
        bookingId: booking1Id,
        transactionId: 'GW-TXN-BAD-1',
        amount: 2240,
        currency: 'INR',
      });
      const badSigRes = await api(baseUrl, '/api/payments/webhook', {
        method: 'POST',
        headers: { 'x-webhook-signature': 'deadbeef123456' },
        rawBody: badPayload,
      });
      assert.equal(badSigRes.status, 401);

      // 2. Currency mismatch -> 400 (even with valid signature!)
      const badCurrRaw = JSON.stringify({
        eventId: 'evt-bad-curr-1',
        eventType: 'PAYMENT_SUCCEEDED',
        bookingId: booking1Id,
        transactionId: 'GW-TXN-CURR-1',
        amount: 2240,
        currency: 'USD',
      });
      const badCurrRes = await api(baseUrl, '/api/payments/webhook', {
        method: 'POST',
        headers: { 'x-webhook-signature': signWebhook(badCurrRaw, webhookSecret) },
        rawBody: badCurrRaw,
      });
      assert.equal(badCurrRes.status, 400);

      // 3. Amount exceeding booking balance -> 400
      const overAmtRaw = JSON.stringify({
        eventId: 'evt-over-amt-1',
        eventType: 'PAYMENT_SUCCEEDED',
        bookingId: booking1Id,
        transactionId: 'GW-TXN-OVER-1',
        amount: 99999,
        currency: 'INR',
      });
      const overAmtRes = await api(baseUrl, '/api/payments/webhook', {
        method: 'POST',
        headers: { 'x-webhook-signature': signWebhook(overAmtRaw, webhookSecret) },
        rawBody: overAmtRaw,
      });
      assert.equal(overAmtRes.status, 400);

      // 4. Invalid booking reference -> 404
      const missingBkRaw = JSON.stringify({
        eventId: 'evt-missing-bk-1',
        eventType: 'PAYMENT_SUCCEEDED',
        bookingId: new mongoose.Types.ObjectId().toString(),
        transactionId: 'GW-TXN-NOBK-1',
        amount: 1000,
        currency: 'INR',
      });
      const missingBkRes = await api(baseUrl, '/api/payments/webhook', {
        method: 'POST',
        headers: { 'x-webhook-signature': signWebhook(missingBkRaw, webhookSecret) },
        rawBody: missingBkRaw,
      });
      assert.equal(missingBkRes.status, 404);

      // 5. Valid PAYMENT_SUCCEEDED webhook
      webhookTxnId = 'GW-TXN-J-1001';
      const successRaw = JSON.stringify({
        provider: 'RAZORPAY',
        eventId: 'evt-succ-1001',
        eventType: 'PAYMENT_SUCCEEDED',
        bookingId: booking1Id,
        transactionId: webhookTxnId,
        amount: 2240,
        currency: 'INR',
        method: 'UPI',
      });
      const succRes = await api(baseUrl, '/api/payments/webhook', {
        method: 'POST',
        headers: { 'x-webhook-signature': signWebhook(successRaw, webhookSecret) },
        rawBody: successRaw,
      });
      assert.equal(succRes.status, 200);
      assert.equal(succRes.json.data.processed, true);
      assert.equal(succRes.json.data.duplicate, false);
      assert.equal(succRes.json.data.payment.status, 'SUCCESS');
      assert.equal(succRes.json.data.booking.paymentStatus, 'PAID');

      const folioAfterPaid = await Folio.findOne({ bookingId: booking1Id }).lean();
      assert.equal(folioAfterPaid.totalPaid, 2240);
      assert.equal(folioAfterPaid.balanceDue, 0);

      // 6. Duplicate webhook delivery -> ignored cleanly without creating duplicate Payment!
      const dupRes = await api(baseUrl, '/api/payments/webhook', {
        method: 'POST',
        headers: { 'x-webhook-signature': signWebhook(successRaw, webhookSecret) },
        rawBody: successRaw,
      });
      assert.equal(dupRes.status, 200);
      assert.equal(dupRes.json.data.duplicate, true);
      assert.equal(dupRes.json.data.processed, false);
      assert.equal(await Payment.countDocuments({ bookingId: booking1Id }), 1);

      // 7. PAYMENT_FAILED webhook on booking 2
      const failRaw = JSON.stringify({
        provider: 'RAZORPAY',
        eventId: 'evt-fail-2001',
        eventType: 'PAYMENT_FAILED',
        bookingId: booking2Id,
        transactionId: 'GW-TXN-J-FAIL',
        amount: 1000,
        currency: 'INR',
        method: 'CREDIT_CARD',
        reason: 'Insufficient balance',
      });
      const failRes = await api(baseUrl, '/api/payments/webhook', {
        method: 'POST',
        headers: { 'x-webhook-signature': signWebhook(failRaw, webhookSecret) },
        rawBody: failRaw,
      });
      assert.equal(failRes.status, 200);
      assert.equal(failRes.json.data.payment.status, 'FAILED');
      assert.equal((await Booking.findById(booking2Id).lean()).paymentStatus, 'UNPAID');

      // 8. PAYMENT_REFUNDED webhook on booking 1 (partial refund 500)
      const refundRaw = JSON.stringify({
        provider: 'RAZORPAY',
        eventId: 'evt-ref-1001',
        eventType: 'PAYMENT_REFUNDED',
        bookingId: booking1Id,
        transactionId: webhookTxnId,
        refundTransactionId: 'GW-REF-J-1001',
        amount: 500,
        currency: 'INR',
      });
      const refRes = await api(baseUrl, '/api/payments/webhook', {
        method: 'POST',
        headers: { 'x-webhook-signature': signWebhook(refundRaw, webhookSecret) },
        rawBody: refundRaw,
      });
      assert.equal(refRes.status, 200);
      assert.equal(refRes.json.data.payment.status, 'PARTIALLY_REFUNDED');
      assert.equal(refRes.json.data.payment.refundedAmount, 500);
      assert.equal(refRes.json.data.booking.paymentStatus, 'PARTIALLY_REFUNDED');

      const webhookEventsCount = await PaymentWebhookEvent.countDocuments({ processingStatus: 'PROCESSED' });
      assert.equal(webhookEventsCount, 3);
    }),

    testCase('J4: CSV Reports Export permissions, tenant/branch scoping, date filters & formula injection protection', async () => {
      // Receptionist without reports.export -> 403
      const noPermExport = await api(baseUrl, '/api/reports/export?type=bookings', {
        token: recepToken,
      });
      assert.equal(noPermExport.status, 403);

      // Branch Manager (assigned to Branch A only) exports guests CSV -> only Branch A guest appears, formula-escaped!
      const guestCsvRes = await api(baseUrl, '/api/reports/export?type=guests', {
        token: bmAToken,
      });
      assert.equal(guestCsvRes.status, 200);
      assert.ok(guestCsvRes.headers.get('content-type').includes('text/csv'));
      assert.ok(guestCsvRes.headers.get('content-disposition').includes('guests-report.csv'));
      // Formula prefix escaped with leading single quote!
      assert.ok(guestCsvRes.text.includes("'=CMD(\"\"calc\"\")"));
      // Branch B guest '+SUM(1,2) Guest' must NOT appear in BM Alpha's export!
      assert.equal(guestCsvRes.text.includes('+SUM(1,2)'), false);

      // Tenant 2 owner cannot export Tenant 1 Branch A -> 403
      const crossTenantCsv = await api(
        baseUrl,
        `/api/reports/export?type=bookings&propertyId=${branchAId}`,
        { token: owner2Token }
      );
      assert.equal(crossTenantCsv.status, 403);

      // Tenant 1 Owner exports bookings filtered by date range (only May 2027 -> returns Booking 2, excludes Booking 1)
      const mayBookingsCsv = await api(
        baseUrl,
        '/api/reports/export?type=bookings&fromDate=2027-05-01&toDate=2027-05-31',
        { token: owner1Token }
      );
      assert.equal(mayBookingsCsv.status, 200);
      assert.equal(mayBookingsCsv.text.includes('2027-05-01'), true);
      assert.equal(mayBookingsCsv.text.includes('2027-04-01'), false);

      // Revenue, Payments, Occupancy CSV exports succeed for authorized owner
      for (const reportType of ['revenue', 'payments', 'occupancy']) {
        const res = await api(baseUrl, `/api/reports/export?type=${reportType}`, {
          token: owner1Token,
        });
        assert.equal(res.status, 200);
        assert.ok(res.headers.get('content-type').includes('text/csv'));
      }
    }),

    testCase('J5, J6, J7, J8: Validation, rate limits, multi-origin CORS & sanitized structured logging', async () => {
      // J5 validation checks on all 6 audit routes
      const invalidBkId = await api(baseUrl, '/api/bookings/not-an-id', {
        method: 'PUT',
        token: owner1Token,
        body: { specialRequests: 'late' },
      });
      assert.equal(invalidBkId.status, 400);

      const unknownFieldBk = await api(baseUrl, `/api/bookings/${booking1Id}`, {
        method: 'PUT',
        token: owner1Token,
        body: { unexpectedHackField: true },
      });
      assert.equal(unknownFieldBk.status, 400);

      const invalidCancelId = await api(baseUrl, '/api/bookings/bad-id/cancel', {
        method: 'POST',
        token: owner1Token,
        body: { reason: 'test' },
      });
      assert.equal(invalidCancelId.status, 400);

      const invalidHkId = await api(baseUrl, '/api/housekeeping/tasks/bad-id', {
        method: 'PUT',
        token: owner1Token,
        body: { description: 'clean' },
      });
      assert.equal(invalidHkId.status, 400);

      const invalidMaintId = await api(baseUrl, '/api/maintenance/bad-id', {
        method: 'PUT',
        token: owner1Token,
        body: { priority: 'HIGH' },
      });
      assert.equal(invalidMaintId.status, 400);

      const invalidPubAvail = await api(
        baseUrl,
        `/api/public/hotels/${branchAId}/availability?checkIn=2027-06-10&checkOut=2027-06-05`
      );
      assert.equal(invalidPubAvail.status, 400);

      const badCalendar = await api(
        baseUrl,
        '/api/bookings/calendar?startDate=2027-08-10&endDate=2027-08-01',
        { token: owner1Token }
      );
      assert.equal(badCalendar.status, 400);

      // J7: Multi-origin CORS behavior
      const validOriginAdmin = await api(baseUrl, '/api/health', {
        headers: { Origin: 'http://admin.hotel.local' },
      });
      assert.equal(validOriginAdmin.status, 200);
      assert.equal(
        validOriginAdmin.headers.get('access-control-allow-origin'),
        'http://admin.hotel.local'
      );
      assert.equal(validOriginAdmin.headers.get('access-control-allow-credentials'), 'true');

      const validOriginCustomer = await api(baseUrl, '/api/health', {
        headers: { Origin: 'http://booking.hotel.local' },
      });
      assert.equal(validOriginCustomer.status, 200);
      assert.equal(
        validOriginCustomer.headers.get('access-control-allow-origin'),
        'http://booking.hotel.local'
      );

      // Requests without Origin header (e.g., native mobile apps) succeed
      const noOriginRes = await api(baseUrl, '/api/health');
      assert.equal(noOriginRes.status, 200);

      // Unauthorized Origin rejected with 403
      const blockedOrigin = await api(baseUrl, '/api/public/hotels', {
        headers: { Origin: 'https://malicious-site.example' },
      });
      assert.equal(blockedOrigin.status, 403);

      // J8: Structured request logs include correlation ID and exclude sensitive secrets/passwords
      assert.ok(validOriginAdmin.headers.get('x-request-id'));
      const joinedLogs = capturedLogs.join('\n');
      assert.ok(joinedLogs.includes('"type":"http_request"'));
      assert.ok(joinedLogs.includes('"correlationId"'));
      assert.equal(joinedLogs.includes('Password@123'), false);
      assert.equal(joinedLogs.includes('NewPassword@456'), false);
      assert.equal(joinedLogs.includes(webhookSecret), false);
      assert.equal(joinedLogs.includes(owner1Token), false);

      // J6: Auth strict rate limiting returns 429 after limit exceeded
      let authRateLimited = false;
      for (let i = 0; i < 15; i++) {
        const res = await api(baseUrl, '/api/auth/resend-verification', {
          method: 'POST',
          body: { email: 'verifyuser@phasej.test' },
        });
        if (res.status === 429) {
          authRateLimited = true;
          break;
        }
      }
      assert.equal(authRateLimited, true);

      // J6: Public API rate limiting returns 429 when limit exceeded
      const tightPublicApp = createApp({
        allowedOrigins: ['http://admin.hotel.local'],
        publicLimiterMiddleware: createApiRateLimiter({
          windowMs: 60 * 1000,
          max: 3,
          message: 'Public rate limit exceeded.',
        }),
      });
      const tightSrv = await new Promise((resolve) => {
        const s = tightPublicApp.listen(0, '127.0.0.1', () => resolve(s));
      });
      const tightUrl = `http://127.0.0.1:${tightSrv.address().port}`;
      try {
        for (let i = 0; i < 3; i++) {
          const okRes = await api(tightUrl, '/api/public/hotels');
          assert.equal(okRes.status, 200);
        }
        const limitedRes = await api(tightUrl, '/api/public/hotels');
        assert.equal(limitedRes.status, 429);
      } finally {
        await new Promise((resolve) => tightSrv.close(resolve));
      }
    }),
  ];

  for (const tc of suite) {
    process.stdout.write(`Running: ${tc.name} ... `);
    try {
      await tc.fn();
      console.log('PASS');
      results.push({ name: tc.name, passed: true });
    } catch (error) {
      console.log('FAIL');
      console.error(error);
      results.push({ name: tc.name, passed: false, error: error.message });
    }
  }

  await new Promise((resolve) => server.close(resolve));
  await disconnectDatabase();

  const passedCount = results.filter((r) => r.passed).length;
  console.log(`\nPhase J Test Summary: ${passedCount}/${results.length} passed`);
  if (passedCount !== results.length) {
    process.exitCode = 1;
  }
}

runPhaseJTests().catch(async (err) => {
  console.error('Fatal Phase J test runner error:', err);
  await disconnectDatabase().catch(() => {});
  process.exitCode = 1;
});
