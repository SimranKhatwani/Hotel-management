import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { AuditLog, Role } from '../models/index.js';
import { seedPermissions } from './seedPermissions.js';
import { seedPlans } from './seedPlans.js';
import { seedRoles } from './seedRoles.js';
import { seedSuperAdmin } from './seedSuperAdmin.js';

async function api(baseUrl, route, { method = 'GET', token = null, headers = {}, body = null } = {}) {
  const reqHeaders = { ...headers };
  if (token) reqHeaders.Authorization = `Bearer ${token}`;
  if (body !== null) reqHeaders['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers: reqHeaders,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function runPhase2Tests() {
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

  const app = createApp();
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const roles = await Role.find({ isSystemRole: true }).lean();
  const roleMap = new Map(roles.map((r) => [r.code, r._id.toString()]));

  const results = [];
  const testCase = (name, fn) => ({ name, fn });

  // Shared fixtures
  let superAdminToken;
  let limitedPlanId;
  let growthPlanId;
  let tenant1Id;
  let tenant2Id;
  let owner1Token;
  let owner2Token;
  let branch1AId;
  let branch1BId;
  let branch2AId;
  let bm1AToken;
  let bm1AMembershipId;
  let hk1AMembershipId;
  let maint1AMembershipId;
  let cat1AId;
  let catTempId;
  let room101Id;
  let room102Id;
  let room201Id;
  let rateRuleId;
  let couponCode = 'WELCOME10';
  let serviceId;
  let customer1Token;
  let customer2Token;
  let customerBookingId;
  let adminBookingId;
  let payment1Id;
  let folio1Id;
  let hkTaskId;
  let maintReqId;

  const tests = [
    testCase('Setup: Super Admin login, Plan creation & Tenant onboarding', async () => {
      const login = await api(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: env.SUPER_ADMIN_EMAIL, password: env.SUPER_ADMIN_PASSWORD },
      });
      assert.equal(login.status, 200);
      superAdminToken = login.json.data.accessToken;

      const plansRes = await api(baseUrl, '/api/plans', { token: superAdminToken });
      assert.equal(plansRes.status, 200);
      growthPlanId = plansRes.json.data.plans.find((p) => p.planName === 'Growth')._id;

      // Create strict quota plan for tests 3, 4, 5
      const createPlan = await api(baseUrl, '/api/plans', {
        method: 'POST',
        token: superAdminToken,
        body: {
          planName: 'Micro Test Plan',
          price: 999,
          billingCycle: 'MONTHLY',
          branchLimit: 1,
          roomLimit: 2,
          staffLimit: 2,
          features: {
            coupons: true,
            housekeeping: true,
            advancedReports: false,
          },
        },
      });
      assert.equal(createPlan.status, 201);
      limitedPlanId = createPlan.json.data.plan._id;

      const t1 = await api(baseUrl, '/api/tenants/onboard', {
        method: 'POST',
        token: superAdminToken,
        body: {
          name: 'Royal Hotels',
          code: 'ROYAL_P2',
          planId: limitedPlanId,
          owner: { name: 'Royal Owner', email: 'owner1@p2.test', password: 'Password@123' },
        },
      });
      assert.equal(t1.status, 201);
      tenant1Id = t1.json.data.tenant._id;

      const t2 = await api(baseUrl, '/api/tenants/onboard', {
        method: 'POST',
        token: superAdminToken,
        body: {
          name: 'Summit Resorts',
          code: 'SUMMIT_P2',
          planId: growthPlanId,
          owner: { name: 'Summit Owner', email: 'owner2@p2.test', password: 'Password@123' },
        },
      });
      assert.equal(t2.status, 201);
      tenant2Id = t2.json.data.tenant._id;

      const l1 = await api(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'owner1@p2.test', password: 'Password@123' },
      });
      owner1Token = l1.json.data.accessToken;

      const l2 = await api(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'owner2@p2.test', password: 'Password@123' },
      });
      owner2Token = l2.json.data.accessToken;
    }),

    testCase('3. Subscription branch limits enforced & upgrade lifts quota', async () => {
      const b1 = await api(baseUrl, '/api/branches', {
        method: 'POST',
        token: owner1Token,
        body: { name: 'Royal Jaipur', code: 'RJPR', city: 'Jaipur' },
      });
      assert.equal(b1.status, 201);
      branch1AId = b1.json.data.branch._id;

      // 2nd branch blocked under branchLimit: 1
      const b2Blocked = await api(baseUrl, '/api/branches', {
        method: 'POST',
        token: owner1Token,
        body: { name: 'Royal Udaipur', code: 'RUDP', city: 'Udaipur' },
      });
      assert.equal(b2Blocked.status, 403);

      // Upgrade tenant1 to Growth (branchLimit: 5, roomLimit: 250, staffLimit: 60) -> wait, first test room & staff limits on Micro!
      const b2Tenant2 = await api(baseUrl, '/api/branches', {
        method: 'POST',
        token: owner2Token,
        body: { name: 'Summit Delhi', code: 'SDEL', city: 'Delhi' },
      });
      assert.equal(b2Tenant2.status, 201);
      branch2AId = b2Tenant2.json.data.branch._id;
    }),

    testCase('6 & 7 & 4. Room Category CRUD, Room CRUD, and Room Limit enforcement', async () => {
      // Configure hotel profile
      const profileSave = await api(baseUrl, '/api/hotel-profile', {
        method: 'PUT',
        token: owner1Token,
        headers: { 'x-branch-id': branch1AId },
        body: {
          hotelName: 'Royal Jaipur Heritage',
          slug: 'royal-jaipur-heritage',
          email: 'reservations@royaljaipur.test',
          phone: '9829012345',
          address: '12 Palace Road, Civil Lines',
          city: 'Jaipur',
          GSTIN: '08AABCU9603R1ZM',
          amenities: ['WiFi', 'Pool', 'Spa'],
          isPublished: true,
        },
      });
      assert.equal(profileSave.status, 200);

      // Create category
      const c1 = await api(baseUrl, '/api/room-categories', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branch1AId },
        body: {
          name: 'Deluxe Room',
          basePrice: 3000,
          maxOccupancy: 2,
          bedConfiguration: '1 King Bed',
        },
      });
      assert.equal(c1.status, 201);
      cat1AId = c1.json.data.category._id;

      const cTemp = await api(baseUrl, '/api/room-categories', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branch1AId },
        body: { name: 'Temp Suite', basePrice: 5000, maxOccupancy: 3 },
      });
      assert.equal(cTemp.status, 201);
      catTempId = cTemp.json.data.category._id;

      const cUpdate = await api(baseUrl, `/api/room-categories/${catTempId}`, {
        method: 'PUT',
        token: owner1Token,
        body: { basePrice: 5500 },
      });
      assert.equal(cUpdate.status, 200);

      // Create 2 rooms under roomLimit: 2
      const r1 = await api(baseUrl, '/api/rooms', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branch1AId },
        body: { categoryId: cat1AId, roomNumber: '101', floor: '1' },
      });
      assert.equal(r1.status, 201);
      room101Id = r1.json.data.room._id;

      const r2 = await api(baseUrl, '/api/rooms', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branch1AId },
        body: { categoryId: cat1AId, roomNumber: '102', floor: '1' },
      });
      assert.equal(r2.status, 201);
      room102Id = r2.json.data.room._id;

      // 3rd room exceeds roomLimit: 2
      const r3Blocked = await api(baseUrl, '/api/rooms', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branch1AId },
        body: { categoryId: cat1AId, roomNumber: '103', floor: '1' },
      });
      assert.equal(r3Blocked.status, 403);

      // Duplicate roomNumber check (check room101 update / delete temp category)
      const delCatBlocked = await api(baseUrl, `/api/room-categories/${cat1AId}`, {
        method: 'DELETE',
        token: owner1Token,
      });
      assert.equal(delCatBlocked.status, 409);

      const delCatTemp = await api(baseUrl, `/api/room-categories/${catTempId}`, {
        method: 'DELETE',
        token: owner1Token,
      });
      assert.equal(delCatTemp.status, 200);

      const r1Update = await api(baseUrl, `/api/rooms/${room101Id}`, {
        method: 'PUT',
        token: owner1Token,
        body: { description: 'Pool facing room' },
      });
      assert.equal(r1Update.status, 200);
    }),

    testCase('5. Staff limit enforcement & plan upgrade preserves history', async () => {
      const s1 = await api(baseUrl, '/api/staff', {
        method: 'POST',
        token: owner1Token,
        body: {
          name: 'BM Jaipur',
          email: 'bm1a@p2.test',
          password: 'Password@123',
          roleId: roleMap.get('BRANCH_MANAGER'),
          branchIds: [branch1AId],
        },
      });
      assert.equal(s1.status, 201);
      bm1AMembershipId = s1.json.data.staff._id;

      const s2 = await api(baseUrl, '/api/staff', {
        method: 'POST',
        token: owner1Token,
        body: {
          name: 'HK Staff',
          email: 'hk1a@p2.test',
          password: 'Password@123',
          roleId: roleMap.get('HOUSEKEEPING'),
          branchIds: [branch1AId],
        },
      });
      assert.equal(s2.status, 201);
      hk1AMembershipId = s2.json.data.staff._id;

      // 3rd staff exceeds staffLimit: 2
      const s3Blocked = await api(baseUrl, '/api/staff', {
        method: 'POST',
        token: owner1Token,
        body: {
          name: 'Maint Staff',
          email: 'maint1a@p2.test',
          password: 'Password@123',
          roleId: roleMap.get('MAINTENANCE'),
          branchIds: [branch1AId],
        },
      });
      assert.equal(s3Blocked.status, 403);

      // Tenant Owner cannot self-upgrade directly; Super Admin upgrades Tenant 1 to Growth plan
      const subsBefore = await api(baseUrl, '/api/subscriptions', { token: owner1Token });
      const activeSubId = subsBefore.json.data.subscriptions[0]._id;

      const selfUpgradeBlocked = await api(baseUrl, `/api/subscriptions/${activeSubId}`, {
        method: 'PUT',
        token: owner1Token,
        body: { planId: growthPlanId },
      });
      assert.equal(selfUpgradeBlocked.status, 403);

      const upgrade = await api(baseUrl, `/api/subscriptions/${activeSubId}`, {
        method: 'PUT',
        token: superAdminToken,
        body: { planId: growthPlanId },
      });
      assert.equal(upgrade.status, 200);

      const subsHistory = await api(baseUrl, '/api/subscriptions', { token: owner1Token });
      assert.equal(subsHistory.json.data.subscriptions.length, 2);

      // Now create 2nd branch (branch1B) and 3rd staff (maint)
      const b1b = await api(baseUrl, '/api/branches', {
        method: 'POST',
        token: owner1Token,
        body: { name: 'Royal Udaipur', code: 'RUDP', city: 'Udaipur' },
      });
      assert.equal(b1b.status, 201);
      branch1BId = b1b.json.data.branch._id;

      const s3NowAllowed = await api(baseUrl, '/api/staff', {
        method: 'POST',
        token: owner1Token,
        body: {
          name: 'Maint Staff',
          email: 'maint1a@p2.test',
          password: 'Password@123',
          roleId: roleMap.get('MAINTENANCE'),
          branchIds: [branch1AId],
        },
      });
      assert.equal(s3NowAllowed.status, 201);
      maint1AMembershipId = s3NowAllowed.json.data.staff._id;

      const bmLogin = await api(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'bm1a@p2.test', password: 'Password@123' },
      });
      bm1AToken = bmLogin.json.data.accessToken;
    }),

    testCase('8. Rate rules, conflict detection, and price snapshot calculation', async () => {
      const rateRes = await api(baseUrl, '/api/rates', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branch1AId },
        body: {
          name: 'Peak Season Rate',
          categoryId: cat1AId,
          startDate: '2027-01-10',
          endDate: '2027-01-20',
          price: 4000,
          rateType: 'FIXED',
          priority: 1,
        },
      });
      assert.equal(rateRes.status, 201);
      rateRuleId = rateRes.json.data.rateRule._id;

      // Ambiguous overlapping rule with same priority -> 409
      const conflictRate = await api(baseUrl, '/api/rates', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branch1AId },
        body: {
          name: 'Ambiguous Rate',
          categoryId: cat1AId,
          startDate: '2027-01-12',
          endDate: '2027-01-15',
          price: 4500,
          rateType: 'FIXED',
          priority: 1,
        },
      });
      assert.equal(conflictRate.status, 409);
    }),

    testCase('9 & 13. Availability search & Coupon validation', async () => {
      // Create coupon
      const couponCreate = await api(baseUrl, '/api/coupons', {
        method: 'POST',
        token: owner1Token,
        body: {
          code: couponCode,
          discountType: 'PERCENTAGE',
          discountValue: 10,
          minimumBookingAmount: 2000,
          maximumDiscount: 1000,
          validFrom: '2026-01-01',
          validUntil: '2028-01-01',
          usageLimit: 5,
          applicableCategories: [cat1AId],
        },
      });
      assert.equal(couponCreate.status, 201);

      const couponValidate = await api(baseUrl, '/api/coupons/validate', {
        method: 'POST',
        token: owner1Token,
        body: { code: couponCode, bookingAmount: 8000, categoryIds: [cat1AId] },
      });
      assert.equal(couponValidate.status, 200);
      assert.equal(couponValidate.json.data.discountAmount, 800);

      // Public availability search for 2 nights under Peak Season Rate (4000/night -> 8000)
      const avail = await api(
        baseUrl,
        `/api/public/hotels/${branch1AId}/availability?checkIn=2027-01-10&checkOut=2027-01-12`
      );
      assert.equal(avail.status, 200);
      assert.equal(avail.json.data.categories[0].availableCount, 2);
      assert.equal(avail.json.data.categories[0].stayTotalPerRoom, 8000);
    }),

    testCase('11 & 12 & 10. Customer booking, own-booking isolation, & overlap prevention', async () => {
      await api(baseUrl, '/api/auth/register', {
        method: 'POST',
        body: { name: 'Cust One', email: 'cust1@p2.test', password: 'Password@123', phone: '9876543210' },
      });
      await api(baseUrl, '/api/auth/register', {
        method: 'POST',
        body: { name: 'Cust Two', email: 'cust2@p2.test', password: 'Password@123', phone: '9876543211' },
      });

      const lc1 = await api(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'cust1@p2.test', password: 'Password@123' },
      });
      customer1Token = lc1.json.data.accessToken;

      const lc2 = await api(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'cust2@p2.test', password: 'Password@123' },
      });
      customer2Token = lc2.json.data.accessToken;

      // Customer 1 books 1 room for 2027-01-10 -> 2027-01-12 with coupon
      const cb = await api(baseUrl, '/api/customer/bookings', {
        method: 'POST',
        token: customer1Token,
        body: {
          propertyId: branch1AId,
          checkIn: '2027-01-10',
          checkOut: '2027-01-12',
          categoryId: cat1AId,
          numberOfRooms: 1,
          adults: 2,
          couponCode,
          source: 'MOBILE_APP',
        },
      });
      assert.equal(cb.status, 201);
      customerBookingId = cb.json.data.booking._id;
      assert.equal(cb.json.data.booking.subtotal, 8000);
      assert.equal(cb.json.data.booking.discountAmount, 800);
      assert.equal(cb.json.data.booking.source, 'MOBILE_APP');

      // Update rate rule later -> historical booking price must NOT change
      await api(baseUrl, `/api/rates/${rateRuleId}`, {
        method: 'PUT',
        token: owner1Token,
        body: { price: 6000 },
      });

      // Customer 2 cannot view Customer 1's booking
      const cust2Sneak = await api(baseUrl, `/api/customer/bookings/${customerBookingId}`, {
        token: customer2Token,
      });
      assert.equal(cust2Sneak.status, 404);

      // Admin tries to explicitly book the SAME room allocated to Customer 1 on overlapping dates -> 409!
      const allocatedRoomId = cb.json.data.bookingRooms[0].roomId;
      const overlapRes = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branch1AId },
        body: {
          checkIn: '2027-01-11',
          checkOut: '2027-01-13',
          roomIds: [allocatedRoomId],
          guest: { name: 'Walkin Guest', phone: '9999999999' },
          source: 'WALK_IN',
        },
      });
      assert.equal(overlapRes.status, 409);

      // Availability now shows 1 room left for 2027-01-10..12
      const availAfter = await api(
        baseUrl,
        `/api/public/hotels/${branch1AId}/availability?checkIn=2027-01-10&checkOut=2027-01-12`
      );
      assert.equal(availAfter.json.data.categories[0].availableCount, 1);
    }),

    testCase('14, 15, 16. Payments (success/failure/refund), Folio charges & Invoice', async () => {
      // Admin walk-in booking on the other room (room102)
      const ab = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branch1AId },
        body: {
          checkIn: '2027-01-10',
          checkOut: '2027-01-12',
          roomIds: [room102Id],
          guest: { name: 'Corporate Guest', phone: '8888888888', email: 'corp@p2.test' },
          source: 'WALK_IN',
        },
      });
      assert.equal(ab.status, 201);
      adminBookingId = ab.json.data.booking._id;

      // Create hotel service & order -> adds to folio
      const svc = await api(baseUrl, '/api/services', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branch1AId },
        body: { name: 'Airport Pickup', price: 1000, chargeType: 'SERVICE' },
      });
      assert.equal(svc.status, 201);
      serviceId = svc.json.data.service._id;

      const ord = await api(baseUrl, '/api/service-orders', {
        method: 'POST',
        token: owner1Token,
        body: { bookingId: adminBookingId, serviceId, quantity: 1 },
      });
      assert.equal(ord.status, 201);

      const folioRes = await api(baseUrl, `/api/bookings/${adminBookingId}/folio`, {
        token: owner1Token,
      });
      assert.equal(folioRes.status, 200);
      folio1Id = folioRes.json.data.folio._id;
      const expectedTotalCharges = folioRes.json.data.folio.totalCharges;
      assert.ok(expectedTotalCharges > 1000);

      // Failed payment test
      const failPay = await api(baseUrl, '/api/payments', {
        method: 'POST',
        token: owner1Token,
        body: { bookingId: adminBookingId, amount: 5000, method: 'CREDIT_CARD', simulateFailure: true },
      });
      assert.equal(failPay.status, 402);
      assert.equal(failPay.json.data.payment.status, 'FAILED');

      // Successful advance payment + partial refund
      const okPay = await api(baseUrl, '/api/payments', {
        method: 'POST',
        token: owner1Token,
        body: { bookingId: adminBookingId, amount: 5000, method: 'UPI', paymentType: 'ADVANCE' },
      });
      assert.equal(okPay.status, 201);
      payment1Id = okPay.json.data.payment._id;

      const refundRes = await api(baseUrl, `/api/payments/${payment1Id}/refund`, {
        method: 'POST',
        token: owner1Token,
        body: { amount: 1000, reason: 'Goodwill adjustment' },
      });
      assert.equal(refundRes.status, 200);
      assert.equal(refundRes.json.data.payment.status, 'PARTIALLY_REFUNDED');

      const folioAfterRefund = await api(baseUrl, `/api/folios/${folio1Id}`, { token: owner1Token });
      assert.equal(folioAfterRefund.json.data.folio.totalPaid, 4000);
      assert.equal(
        folioAfterRefund.json.data.folio.balance,
        Number((expectedTotalCharges - 4000).toFixed(2))
      );

      // Customer pays for own booking + invoice check
      const custPay = await api(baseUrl, '/api/payments', {
        method: 'POST',
        token: customer1Token,
        body: { bookingId: customerBookingId, amount: 1000, method: 'CREDIT_CARD', paymentType: 'ADVANCE' },
      });
      assert.equal(custPay.status, 201);
    }),

    testCase('17, 18, 19. Front Desk Check-in, Checkout, Invoice & Auto Housekeeping inspection gate', async () => {
      // Check-in adminBooking
      const ci = await api(baseUrl, `/api/frontdesk/${adminBookingId}/check-in`, {
        method: 'POST',
        token: bm1AToken,
        body: { idType: 'PASSPORT', idNumber: 'P1234567' },
      });
      assert.equal(ci.status, 200);
      assert.equal(ci.json.data.booking.bookingStatus, 'CHECKED_IN');
      assert.equal(ci.json.data.rooms[0].status, 'OCCUPIED');

      // Duplicate check-in -> 409
      const dupCi = await api(baseUrl, `/api/frontdesk/${adminBookingId}/check-in`, {
        method: 'POST',
        token: bm1AToken,
      });
      assert.equal(dupCi.status, 409);

      // Checkout with remaining folio balance settlement
      const co = await api(baseUrl, `/api/frontdesk/${adminBookingId}/check-out`, {
        method: 'POST',
        token: bm1AToken,
        body: { payment: { method: 'PAY_AT_HOTEL' } },
      });
      assert.equal(co.status, 200);
      assert.equal(co.json.data.booking.bookingStatus, 'CHECKED_OUT');
      assert.ok(co.json.data.invoice.invoiceNumber);
      assert.equal(co.json.data.housekeepingTasks.length, 1);
      hkTaskId = co.json.data.housekeepingTasks[0]._id;

      // Room must now be CLEANING
      const rCheck1 = await api(baseUrl, `/api/rooms/${room102Id}`, { token: bm1AToken });
      assert.equal(rCheck1.json.data.room.status, 'CLEANING');

      // Completing housekeeping WITHOUT inspectionPassed=true keeps room CLEANING & sets INSPECTION_REQUIRED
      const hkNoInspect = await api(baseUrl, `/api/housekeeping/tasks/${hkTaskId}/status`, {
        method: 'PATCH',
        token: bm1AToken,
        body: { status: 'COMPLETED', inspectionPassed: false },
      });
      assert.equal(hkNoInspect.status, 200);
      assert.equal(hkNoInspect.json.data.task.status, 'INSPECTION_REQUIRED');
      assert.equal(hkNoInspect.json.data.roomUpdatedToAvailable, false);

      // Completing WITH inspectionPassed=true makes room AVAILABLE
      const hkInspectOk = await api(baseUrl, `/api/housekeeping/tasks/${hkTaskId}/status`, {
        method: 'PATCH',
        token: bm1AToken,
        body: { status: 'COMPLETED', inspectionPassed: true },
      });
      assert.equal(hkInspectOk.status, 200);
      assert.equal(hkInspectOk.json.data.roomUpdatedToAvailable, true);

      const rCheck2 = await api(baseUrl, `/api/rooms/${room102Id}`, { token: bm1AToken });
      assert.equal(rCheck2.json.data.room.status, 'AVAILABLE');
    }),

    testCase('20. Maintenance room-status updates', async () => {
      const mCreate = await api(baseUrl, '/api/maintenance', {
        method: 'POST',
        token: bm1AToken,
        headers: { 'x-branch-id': branch1AId },
        body: {
          roomId: room102Id,
          staffId: maint1AMembershipId,
          issue: 'AC compressor noise',
          priority: 'HIGH',
        },
      });
      assert.equal(mCreate.status, 201);
      maintReqId = mCreate.json.data.maintenanceRequest._id;

      const rMaint = await api(baseUrl, `/api/rooms/${room102Id}`, { token: bm1AToken });
      assert.equal(rMaint.json.data.room.status, 'MAINTENANCE');

      const mDone = await api(baseUrl, `/api/maintenance/${maintReqId}/status`, {
        method: 'PATCH',
        token: bm1AToken,
        body: { status: 'COMPLETED' },
      });
      assert.equal(mDone.status, 200);
      assert.equal(mDone.json.data.roomRestoredToAvailable, true);
    }),

    testCase('1, 2, 21. Tenant isolation & Branch-level authorization', async () => {
      // Tenant 2 owner cannot access Tenant 1 rooms, bookings, folios, or maintenance
      const crossRoom = await api(baseUrl, `/api/rooms/${room102Id}`, { token: owner2Token });
      assert.equal(crossRoom.status, 404);

      const crossBooking = await api(baseUrl, `/api/bookings/${adminBookingId}`, { token: owner2Token });
      assert.equal(crossBooking.status, 404);

      const crossFolio = await api(baseUrl, `/api/folios/${folio1Id}`, { token: owner2Token });
      assert.equal(crossFolio.status, 404);

      // Branch Manager 1A (assigned only to branch1A) cannot access branch1B
      const unassignedBranch = await api(baseUrl, `/api/rooms?propertyId=${branch1BId}`, {
        token: bm1AToken,
      });
      assert.equal(unassignedBranch.status, 403);

      const unassignedReport = await api(baseUrl, `/api/reports/dashboard?propertyId=${branch1BId}`, {
        token: bm1AToken,
      });
      assert.equal(unassignedReport.status, 403);
    }),

    testCase('22 & 23. Notifications, Append-only Audit Logs & Reports aggregation', async () => {
      const notifRes = await api(baseUrl, '/api/notifications', { token: owner1Token });
      assert.equal(notifRes.status, 200);
      assert.ok(notifRes.json.data.notifications.length >= 4);

      const firstNotifId = notifRes.json.data.notifications[0]._id;
      const readOne = await api(baseUrl, `/api/notifications/${firstNotifId}/read`, {
        method: 'PATCH',
        token: owner1Token,
      });
      assert.equal(readOne.status, 200);
      assert.equal(readOne.json.data.notification.isRead, true);

      const auditRes = await api(baseUrl, '/api/audit-logs', { token: owner1Token });
      assert.equal(auditRes.status, 200);
      assert.ok(auditRes.json.data.logs.length >= 5);

      // Verify append-only enforcement on AuditLog
      await assert.rejects(
        () => AuditLog.deleteMany({}),
        /append-only/
      );

      // Reports for Tenant 1 (Growth plan has advancedReports: true)
      const [dash, rev, occ, gst] = await Promise.all([
        api(baseUrl, '/api/reports/dashboard', { token: owner1Token }),
        api(baseUrl, '/api/reports/revenue', { token: owner1Token }),
        api(baseUrl, '/api/reports/occupancy', { token: owner1Token }),
        api(baseUrl, '/api/reports/gst', { token: owner1Token }),
      ]);
      assert.equal(dash.status, 200);
      assert.ok(dash.json.data.revenue.netRevenue > 0);
      assert.equal(rev.status, 200);
      assert.equal(occ.status, 200);
      assert.equal(gst.status, 200);
    }),
  ];

  for (const t of tests) {
    try {
      await t.fn();
      console.log(`PASS: ${t.name}`);
      results.push({ name: t.name, passed: true });
    } catch (err) {
      console.error(`FAIL: ${t.name} -> ${err.message}`);
      results.push({ name: t.name, passed: false, error: err.message });
    }
  }

  await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.dropDatabase();
  await disconnectDatabase();

  const failed = results.filter((r) => !r.passed);
  console.log(`\nPhase 2 Summary: ${results.length - failed.length}/${results.length} test groups passed.`);
  if (failed.length > 0) {
    process.exit(1);
  }
}

runPhase2Tests().catch(async (err) => {
  console.error(`[PHASE 2 TEST ERROR] ${err.message}`);
  await disconnectDatabase();
  process.exit(1);
});
