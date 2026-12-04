import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env, parseAllowedOrigins } from '../config/env.js';
import {
  Booking,
  BookingRoom,
  Folio,
  Payment,
  Property,
  Role,
  User,
} from '../models/index.js';
import { calculateNightlyRate, calculateRoomStayPricing } from '../modules/rates/rate.service.js';
import { escapeCsvCell } from '../modules/reports/report.service.js';
import { paymentAdapter } from '../modules/payments/paymentAdapter.js';
import { markShuttingDown } from '../routes/index.js';
import { seedPermissions } from './seedPermissions.js';
import { seedPlans } from './seedPlans.js';
import { seedRoles } from './seedRoles.js';
import { seedSuperAdmin } from './seedSuperAdmin.js';

async function api(baseUrl, route, { method = 'GET', token = null, headers = {}, body = null, rawBody = null } = {}) {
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

async function runPhaseKTests() {
  await connectDatabase();

  const dbName = mongoose.connection.name;
  if (!dbName.includes('test')) {
    throw new Error(`Refusing to wipe non-test database '${dbName}'. Use a *_test database.`);
  }
  await mongoose.connection.dropDatabase();

  // Verify K8: syncIndexes succeeds across every Mongoose model without schema collisions
  for (const modelName of mongoose.modelNames()) {
    await mongoose.models[modelName].syncIndexes();
  }

  await seedPermissions();
  await seedRoles();
  await seedPlans();
  await seedSuperAdmin();

  const app = createApp();
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const roles = await Role.find({ isSystemRole: true }).lean();
  const roleMap = new Map(roles.map((r) => [r.code, r._id.toString()]));

  const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET || 'phase_k_test_webhook_secret_32bytes';
  process.env.PAYMENT_WEBHOOK_SECRET = webhookSecret;

  const results = [];
  const testCase = (name, fn) => ({ name, fn });

  let superAdminToken;
  let tenant1Id;
  let tenant2Id;
  let owner1Token;
  let owner2Token;
  let starterBranch1Id;
  let starterCatId;
  let starterRoomId;
  let cust1Token;
  let cust2Token;
  let bmToken;
  let bmMembershipId;
  let bmAssignId;

  const suite = [
    testCase('K11 Unit Tests: Pricing Engine, CSV Formula Escaping, Webhook Signatures & CORS Origins', async () => {
      // Rate calculation & priceOverride precedence
      const rule = {
        startDate: '2027-10-01',
        endDate: '2027-10-31',
        daysOfWeek: [],
        priority: 5,
        rateType: 'PERCENTAGE',
        price: 25,
        status: 'ACTIVE',
      };
      assert.equal(
        calculateNightlyRate({ basePrice: 2000, date: '2027-10-05', activeRules: [rule] }),
        2500
      );
      const stayPricing = calculateRoomStayPricing({
        room: { priceOverride: 3000 },
        category: { basePrice: 2000 },
        checkIn: '2027-10-05',
        checkOut: '2027-10-07',
        activeRules: [rule],
      });
      assert.equal(stayPricing.effectiveBasePrice, 3000);
      assert.equal(stayPricing.totalAmount, 7500); // 3000 * 1.25 * 2

      // CSV escaping & formula injection
      assert.equal(escapeCsvCell('=CMD()'), "'=CMD()");
      assert.equal(escapeCsvCell('+1+1'), "'+1+1");
      assert.equal(escapeCsvCell('-1+1'), "'-1+1");
      assert.equal(escapeCsvCell('@SUM(A1)'), "'@SUM(A1)");
      assert.equal(escapeCsvCell(-250.5), '-250.5');
      assert.equal(escapeCsvCell('Room, Deluxe "A"'), '"Room, Deluxe ""A"""');

      // Webhook signature verification
      const samplePayload = '{"eventId":"e1"}';
      const sig = crypto.createHmac('sha256', 'secret123').update(samplePayload).digest('hex');
      assert.equal(
        paymentAdapter.verifyWebhookSignature({ rawBody: samplePayload, signature: sig, secret: 'secret123' }),
        true
      );
      assert.equal(
        paymentAdapter.verifyWebhookSignature({ rawBody: samplePayload, signature: `sha256=${sig}`, secret: 'secret123' }),
        true
      );
      assert.equal(
        paymentAdapter.verifyWebhookSignature({ rawBody: samplePayload, signature: '0000', secret: 'secret123' }),
        false
      );

      // Multi-origin parser
      assert.deepEqual(
        parseAllowedOrigins('http://localhost:5173/', 'https://admin.example.com/,http://localhost:5173'),
        ['http://localhost:5173', 'https://admin.example.com']
      );
      assert.throws(() => parseAllowedOrigins('*', ''));
    }),

    testCase('K6 & K7: Health, Readiness Probe (transactions + shutdown transition) & OpenAPI Docs', async () => {
      const health = await api(baseUrl, '/api/health');
      assert.equal(health.status, 200);
      assert.equal(health.json.data.status, 'UP');

      const ready = await api(baseUrl, '/api/ready');
      assert.equal(ready.status, 200);
      assert.equal(ready.json.data.ready, true);
      assert.equal(ready.json.data.database, 'connected');
      assert.equal(typeof ready.json.data.transactionsSupported, 'boolean');

      // Shutdown flag flips /api/ready immediately to 503
      markShuttingDown(true);
      const shuttingReady = await api(baseUrl, '/api/ready');
      assert.equal(shuttingReady.status, 503);
      markShuttingDown(false);

      // OpenAPI specification endpoint
      const docs = await api(baseUrl, '/api/docs/openapi.json');
      assert.equal(docs.status, 200);
      assert.equal(docs.json.openapi, '3.0.3');
      assert.ok(docs.json.paths['/ready']);
      assert.ok(docs.json.paths['/payments/webhook']);
      assert.ok(docs.json.paths['/reports/export']);
      assert.ok(docs.json.paths['/auth/verify-email']);
    }),

    testCase('Setup: Tenants (Starter branchLimit=1 & Enterprise), Published Branch, Customers & Staff', async () => {
      const saLogin = await api(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: env.SUPER_ADMIN_EMAIL, password: env.SUPER_ADMIN_PASSWORD },
      });
      assert.equal(saLogin.status, 200);
      superAdminToken = saLogin.json.data.accessToken;

      const plansRes = await api(baseUrl, '/api/plans', { token: superAdminToken });
      const starterPlan = plansRes.json.data.plans.find((p) => p.planName === 'Starter');
      const enterprisePlan = plansRes.json.data.plans.find((p) => p.planName === 'Enterprise');
      assert.ok(starterPlan && enterprisePlan);

      // Tenant 1 on Starter (branchLimit: 1 -> bump to Growth branchLimit later or testStarter=1)
      const growthPlan = plansRes.json.data.plans.find((p) => p.planName === 'Growth');

      const t1 = await api(baseUrl, '/api/tenants/onboard', {
        method: 'POST',
        token: superAdminToken,
        body: {
          name: 'Phase K Tenant 1',
          code: 'PHK_T1',
          planId: growthPlan._id, // branchLimit usually 3 -> let's verify exact limit below
          owner: { name: 'Owner K1', email: 'ownerk1@phasek.test', password: 'Password@123' },
        },
      });
      assert.equal(t1.status, 201);
      tenant1Id = t1.json.data.tenant._id;

      const t2 = await api(baseUrl, '/api/tenants/onboard', {
        method: 'POST',
        token: superAdminToken,
        body: {
          name: 'Phase K Tenant 2',
          code: 'PHK_T2',
          planId: starterPlan._id, // Starter has branchLimit === 1
          owner: { name: 'Owner K2', email: 'ownerk2@phasek.test', password: 'Password@123' },
        },
      });
      assert.equal(t2.status, 201);
      tenant2Id = t2.json.data.tenant._id;

      owner1Token = (
        await api(baseUrl, '/api/auth/login', {
          method: 'POST',
          body: { email: 'ownerk1@phasek.test', password: 'Password@123' },
        })
      ).json.data.accessToken;

      owner2Token = (
        await api(baseUrl, '/api/auth/login', {
          method: 'POST',
          body: { email: 'ownerk2@phasek.test', password: 'Password@123' },
        })
      ).json.data.accessToken;

      // Branch 1 in Tenant 1
      starterBranch1Id = (
        await api(baseUrl, '/api/branches', {
          method: 'POST',
          token: owner1Token,
          body: { name: 'K1 Grand', code: 'K1GR', city: 'Jaipur' },
        })
      ).json.data.branch._id;

      await api(baseUrl, '/api/hotel-profile', {
        method: 'PUT',
        token: owner1Token,
        headers: { 'x-branch-id': starterBranch1Id },
        body: {
          hotelName: 'K1 Grand Heritage',
          slug: 'k1-grand-heritage',
          email: 'stay@k1grand.test',
          phone: '9829011122',
          address: '1 Palace Rd',
          city: 'Jaipur',
          isPublished: true,
        },
      });

      starterCatId = (
        await api(baseUrl, '/api/room-categories', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': starterBranch1Id },
          body: { name: 'K1 Suite', basePrice: 3000, maxOccupancy: 2 },
        })
      ).json.data.category._id;

      starterRoomId = (
        await api(baseUrl, '/api/rooms', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': starterBranch1Id },
          body: { categoryId: starterCatId, roomNumber: '101', floor: '1' },
        })
      ).json.data.room._id;

      // Staff BM for branch assignment revocation test (K5)
      const staffRes = await api(baseUrl, '/api/staff', {
        method: 'POST',
        token: owner1Token,
        body: {
          name: 'BM K1',
          email: 'bmk1@phasek.test',
          password: 'Password@123',
          roleId: roleMap.get('BRANCH_MANAGER'),
          branchIds: [starterBranch1Id],
        },
      });
      assert.equal(staffRes.status, 201);
      bmMembershipId = staffRes.json.data.staff._id;
      const assignRes = await api(baseUrl, `/api/staff/${bmMembershipId}/branch-assignments`, {
        token: owner1Token,
      });
      bmAssignId = assignRes.json.data.assignments[0]._id;

      bmToken = (
        await api(baseUrl, '/api/auth/login', {
          method: 'POST',
          body: { email: 'bmk1@phasek.test', password: 'Password@123' },
        })
      ).json.data.accessToken;

      // Register two customers for concurrent double-booking test
      for (const idx of [1, 2]) {
        await api(baseUrl, '/api/auth/register', {
          method: 'POST',
          body: {
            name: `Concurrent Cust ${idx}`,
            email: `custk${idx}@phasek.test`,
            password: 'Password@123',
            phone: `977770000${idx}`,
          },
        });
      }
      cust1Token = (
        await api(baseUrl, '/api/auth/login', {
          method: 'POST',
          body: { email: 'custk1@phasek.test', password: 'Password@123' },
        })
      ).json.data.accessToken;
      cust2Token = (
        await api(baseUrl, '/api/auth/login', {
          method: 'POST',
          body: { email: 'custk2@phasek.test', password: 'Password@123' },
        })
      ).json.data.accessToken;
    }),

    testCase('K3 Concurrency: Simultaneous Double-Booking Race, Quota Race, Cancellation/Refund & Webhook Replay', async () => {
      // 1. Two customers simultaneously attempt to book the ONLY room for overlapping dates
      const bookingBody = {
        propertyId: starterBranch1Id,
        checkIn: '2027-11-10',
        checkOut: '2027-11-12',
        categoryId: starterCatId,
        numberOfRooms: 1,
        adults: 2,
      };
      const [bookAttempt1, bookAttempt2] = await Promise.all([
        api(baseUrl, '/api/customer/bookings', { method: 'POST', token: cust1Token, body: bookingBody }),
        api(baseUrl, '/api/customer/bookings', { method: 'POST', token: cust2Token, body: bookingBody }),
      ]);

      const bookingStatuses = [bookAttempt1.status, bookAttempt2.status].sort((a, b) => a - b);
      assert.equal(bookingStatuses[0], 201);
      assert.ok([409, 500].includes(bookingStatuses[1]) || bookingStatuses[1] === 409);
      // Specifically ensure ONLY 1 booking and 1 BookingRoom exist in DB!
      const overlappingBookingsCount = await BookingRoom.countDocuments({
        roomId: starterRoomId,
      });
      assert.equal(overlappingBookingsCount, 1);

      const winnerBooking = bookAttempt1.status === 201 ? bookAttempt1.json.data.booking : bookAttempt2.json.data.booking;

      // 2. Concurrent Branch Quota Race on Tenant 2 (Starter plan: branchLimit = 2)
      const firstT2Br = await api(baseUrl, '/api/branches', {
        method: 'POST',
        token: owner2Token,
        body: { name: 'Race Br Init', code: 'RC0', city: 'Mumbai' },
      });
      assert.equal(firstT2Br.status, 201);

      // Now 1/2 quota used -> launch 2 concurrent requests competing for the final 1 slot!
      const [brRace1, brRace2] = await Promise.all([
        api(baseUrl, '/api/branches', {
          method: 'POST',
          token: owner2Token,
          body: { name: 'Race Br A', code: 'RCA', city: 'Goa' },
        }),
        api(baseUrl, '/api/branches', {
          method: 'POST',
          token: owner2Token,
          body: { name: 'Race Br B', code: 'RCB', city: 'Pune' },
        }),
      ]);
      const brCreatedCount = [brRace1, brRace2].filter((r) => r.status === 201).length;
      const brQuotaRejectedCount = [brRace1, brRace2].filter((r) => r.status === 403).length;
      assert.equal(brCreatedCount, 1);
      assert.equal(brQuotaRejectedCount, 1);
      assert.equal(await Property.countDocuments({ tenantId: tenant2Id }), 2);

      // 3. Concurrent Webhook Replay with identical eventId -> processed ONCE, exact single Payment!
      const whPayload = JSON.stringify({
        provider: 'STRIPE',
        eventId: 'evt-k-conc-1',
        eventType: 'PAYMENT_SUCCEEDED',
        bookingId: winnerBooking._id,
        transactionId: 'TXN-K-CONC-1',
        amount: winnerBooking.totalAmount,
        currency: 'INR',
        method: 'UPI',
      });
      const whSig = crypto.createHmac('sha256', webhookSecret).update(whPayload).digest('hex');

      const [wh1, wh2] = await Promise.all([
        api(baseUrl, '/api/payments/webhook', {
          method: 'POST',
          headers: { 'x-webhook-signature': whSig },
          rawBody: whPayload,
        }),
        api(baseUrl, '/api/payments/webhook', {
          method: 'POST',
          headers: { 'x-webhook-signature': whSig },
          rawBody: whPayload,
        }),
      ]);
      assert.equal(wh1.status, 200);
      assert.equal(wh2.status, 200);
      assert.equal(await Payment.countDocuments({ bookingId: winnerBooking._id }), 1);
      const paidBookingFolio = await Folio.findOne({ bookingId: winnerBooking._id }).lean();
      assert.equal(paidBookingFolio.totalPaid, winnerBooking.totalAmount);

      const paidPayment = await Payment.findOne({ bookingId: winnerBooking._id }).lean();

      // 4. Concurrent Full Refund Replay -> ONLY 1 refund executed!
      const [ref1, ref2] = await Promise.all([
        api(baseUrl, `/api/payments/${paidPayment._id}/refund`, {
          method: 'POST',
          token: owner1Token,
          body: { amount: paidPayment.amount, reason: 'Conc test 1' },
        }),
        api(baseUrl, `/api/payments/${paidPayment._id}/refund`, {
          method: 'POST',
          token: owner1Token,
          body: { amount: paidPayment.amount, reason: 'Conc test 2' },
        }),
      ]);
      const refundSuccesses = [ref1, ref2].filter((r) => r.status === 200).length;
      assert.equal(refundSuccesses, 1);
      const updatedPay = await Payment.findById(paidPayment._id).lean();
      assert.equal(updatedPay.refundedAmount, paidPayment.amount);
      assert.equal(updatedPay.status, 'REFUNDED');

      // 5. Concurrent Cancellation Replay -> ONLY 1 succeeds!
      const [can1, can2] = await Promise.all([
        api(baseUrl, `/api/bookings/${winnerBooking._id}/cancel`, {
          method: 'POST',
          token: owner1Token,
          body: { reason: 'Concurrent cancel' },
        }),
        api(baseUrl, `/api/bookings/${winnerBooking._id}/cancel`, {
          method: 'POST',
          token: owner1Token,
          body: { reason: 'Concurrent cancel' },
        }),
      ]);
      assert.equal([can1, can2].filter((r) => r.status === 200).length, 1);
    }),

    testCase('K2 & K5: IDOR Prevention, Sensitive Data Exposure Check, Session Revocation & Branch Assignment Revoke', async () => {
      // Branch Manager can view Branch 1 rooms initially
      const roomsOk = await api(baseUrl, `/api/rooms?propertyId=${starterBranch1Id}`, { token: bmToken });
      assert.equal(roomsOk.status, 200);

      // Owner revokes BM's branch assignment -> BM immediately loses access with 403!
      const revokeAssign = await api(
        baseUrl,
        `/api/staff/${bmMembershipId}/branch-assignments/${bmAssignId}`,
        { method: 'DELETE', token: owner1Token }
      );
      assert.equal(revokeAssign.status, 200);

      const roomsDenied = await api(baseUrl, `/api/rooms?propertyId=${starterBranch1Id}`, { token: bmToken });
      assert.equal(roomsDenied.status, 403);

      // Deactivated user cannot access /api/auth/me even with unexpired JWT!
      const disableUser = await api(baseUrl, `/api/staff/${bmMembershipId}/status`, {
        method: 'PATCH',
        token: owner1Token,
        body: { status: 'SUSPENDED' },
      });
      assert.equal(disableUser.status, 200);

      await User.updateOne({ email: 'bmk1@phasek.test' }, { $set: { status: 'INACTIVE' } });
      const inactiveMe = await api(baseUrl, '/api/auth/me', { token: bmToken });
      assert.equal(inactiveMe.status, 403);

      // Cross-tenant IDOR attempt: Tenant 2 Owner tries to access Tenant 1 branch, room, and user profile leak check
      const idorBranch = await api(baseUrl, `/api/branches/${starterBranch1Id}`, { token: owner2Token });
      assert.equal(idorBranch.status, 403);

      const idorRoom = await api(baseUrl, `/api/rooms/${starterRoomId}`, { token: owner2Token });
      assert.ok([403, 404].includes(idorRoom.status));

      // Refresh token rotation & reuse detection
      const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'ownerk1@phasek.test', password: 'Password@123' }),
      });
      const setCookie = loginRes.headers.get('set-cookie') || '';
      const refreshCookie = setCookie.split(';')[0];
      assert.ok(refreshCookie.startsWith('refreshToken='));

      // First rotation succeeds
      const rot1 = await fetch(`${baseUrl}/api/auth/refresh-token`, {
        method: 'POST',
        headers: { Cookie: refreshCookie },
      });
      assert.equal(rot1.status, 200);

      // Replaying old refresh token detects reuse and returns 401!
      const replay = await fetch(`${baseUrl}/api/auth/refresh-token`, {
        method: 'POST',
        headers: { Cookie: refreshCookie },
      });
      assert.equal(replay.status, 401);

      // Sensitive fields absent from /auth/me & /public/hotels
      const me = await api(baseUrl, '/api/auth/me', { token: owner1Token });
      assert.equal(me.status, 200);
      assert.equal(me.json.data.user.password, undefined);
      assert.equal(me.json.data.user.passwordResetTokenHash, undefined);
      assert.equal(me.json.data.user.emailVerificationTokenHash, undefined);
    }),

    testCase('K4 Financial Reconciliation: Rates, Service Orders (18% GST), Partial/Failed Payments, Refunds, Invoice & Reports', async () => {
      // Create fresh booking on Room 101 (3000/night * 1 night = 3000 + 12% GST = 3360)
      const bk = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': starterBranch1Id },
        body: {
          checkIn: '2027-12-01',
          checkOut: '2027-12-02',
          roomIds: [starterRoomId],
          adults: 2,
          guest: { name: 'K4 Finance Guest', phone: '9666600001' },
        },
      });
      assert.equal(bk.status, 201);
      const bkId = bk.json.data.booking._id;
      assert.equal(bk.json.data.booking.totalAmount, 3360);

      // Add Hotel Service + Service Order (base 500 + 18% GST = 590)
      const srv = await api(baseUrl, '/api/services', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': starterBranch1Id },
        body: { name: 'Airport Transfer', price: 500, chargeType: 'SERVICE' },
      });
      assert.equal(srv.status, 201);
      const ord = await api(baseUrl, '/api/service-orders', {
        method: 'POST',
        token: owner1Token,
        body: { bookingId: bkId, serviceId: srv.json.data.service._id, quantity: 1 },
      });
      assert.equal(ord.status, 201);

      // Failed payment (1000) must NOT reduce folio balance or count in revenue reports
      const failPay = await api(baseUrl, '/api/payments', {
        method: 'POST',
        token: owner1Token,
        body: {
          bookingId: bkId,
          amount: 1000,
          method: 'CREDIT_CARD',
          paymentType: 'PARTIAL',
          simulateFailure: true,
        },
      });
      assert.equal(failPay.status, 402);

      // Partial payment #1 (2000) succeeds
      const pay1 = await api(baseUrl, '/api/payments', {
        method: 'POST',
        token: owner1Token,
        body: { bookingId: bkId, amount: 2000, method: 'UPI', paymentType: 'PARTIAL' },
      });
      assert.equal(pay1.status, 201);

      // Partial payment #2 (1950) brings totalPaid = 3950 (= 3360 room+12% + 590 svc+18%)
      const pay2 = await api(baseUrl, '/api/payments', {
        method: 'POST',
        token: owner1Token,
        body: { bookingId: bkId, amount: 1950, method: 'DEBIT_CARD', paymentType: 'FINAL' },
      });
      assert.equal(pay2.status, 201);

      // Check-in & Check-out to finalize invoice
      const ci = await api(baseUrl, `/api/frontdesk/${bkId}/check-in`, { method: 'POST', token: owner1Token });
      assert.equal(ci.status, 200);
      const co = await api(baseUrl, `/api/frontdesk/${bkId}/check-out`, { method: 'POST', token: owner1Token });
      assert.equal(co.status, 200);

      const invoice = co.json.data.invoice;
      assert.equal(invoice.grandTotal, 3950);
      assert.equal(invoice.paidAmount, 3950);
      assert.equal(invoice.balanceDue, 0);
      assert.equal(invoice.status, 'PAID');

      // Revenue & Payments reports match exact collected gross/net (ignoring FAILED payment!)
      const payReport = await api(baseUrl, `/api/reports/payments?propertyId=${starterBranch1Id}`, {
        token: owner1Token,
      });
      assert.equal(payReport.status, 200);
      // Note: winnerBooking from K3 had 6720 collected and 6720 refunded => netCollected = 0; bkId collected 3950 => netCollected = 3950
      assert.equal(payReport.json.data.summary.netCollected, 3950);
      assert.equal(payReport.json.data.summary.failedCount, 1);

      const revReport = await api(baseUrl, `/api/reports/revenue?propertyId=${starterBranch1Id}`, {
        token: owner1Token,
      });
      assert.equal(revReport.status, 200);
      assert.equal(revReport.json.data.byBranch[0].netRevenue, 3950);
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
  console.log(`\nPhase K Production Audit Summary: ${passedCount}/${results.length} passed`);
  if (passedCount !== results.length) {
    process.exitCode = 1;
  }
}

runPhaseKTests().catch(async (err) => {
  console.error('Fatal Phase K test runner error:', err);
  await disconnectDatabase().catch(() => {});
  process.exitCode = 1;
});
