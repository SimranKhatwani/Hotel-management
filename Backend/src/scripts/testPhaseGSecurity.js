import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { Notification, Role } from '../models/index.js';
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

async function runPhaseGTests() {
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

  let superAdminToken;
  let enterprisePlanId;
  let starterPlanId;
  let tenant1Id;
  let tenant2Id;
  let owner1Token;
  let owner2Token;
  let tenant1SubId;
  let tenant2SubId;
  let branchAId;
  let branchBId;
  let bmAToken;
  let bmAMembershipId;
  let staffBMembershipId;
  let catAId;
  let catBId;
  let guestAId;
  let guestBId;
  let returningGuestId;
  let notifAId;
  let notifBId;
  let tenantLevelNotifId;
  let customerToken;
  let bookingAId;

  const tests = [
    testCase('Setup: Onboard tenants, branches, staff, rooms, guests & notifications', async () => {
      const saLogin = await api(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: env.SUPER_ADMIN_EMAIL, password: env.SUPER_ADMIN_PASSWORD },
      });
      assert.equal(saLogin.status, 200);
      superAdminToken = saLogin.json.data.accessToken;

      const plansRes = await api(baseUrl, '/api/plans', { token: superAdminToken });
      starterPlanId = plansRes.json.data.plans.find((p) => p.planName === 'Starter')._id;
      const growthPlanId = plansRes.json.data.plans.find((p) => p.planName === 'Growth')._id;
      enterprisePlanId = plansRes.json.data.plans.find((p) => p.planName === 'Enterprise')._id;

      const t1 = await api(baseUrl, '/api/tenants/onboard', {
        method: 'POST',
        token: superAdminToken,
        body: {
          name: 'Security Tenant One',
          code: 'SEC_T1',
          planId: growthPlanId,
          owner: { name: 'Owner One', email: 'owner1@sec.test', password: 'Password@123' },
        },
      });
      assert.equal(t1.status, 201);
      tenant1Id = t1.json.data.tenant._id;
      tenant1SubId = t1.json.data.subscription._id;

      const t2 = await api(baseUrl, '/api/tenants/onboard', {
        method: 'POST',
        token: superAdminToken,
        body: {
          name: 'Security Tenant Two',
          code: 'SEC_T2',
          planId: starterPlanId,
          owner: { name: 'Owner Two', email: 'owner2@sec.test', password: 'Password@123' },
        },
      });
      assert.equal(t2.status, 201);
      tenant2Id = t2.json.data.tenant._id;
      tenant2SubId = t2.json.data.subscription._id;

      const l1 = await api(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'owner1@sec.test', password: 'Password@123' },
      });
      owner1Token = l1.json.data.accessToken;

      const l2 = await api(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'owner2@sec.test', password: 'Password@123' },
      });
      owner2Token = l2.json.data.accessToken;

      // Create Branch A (published) and Branch B (unpublished)
      const bA = await api(baseUrl, '/api/branches', {
        method: 'POST',
        token: owner1Token,
        body: { name: 'Branch Alpha', code: 'ALPHA', city: 'Jaipur' },
      });
      assert.equal(bA.status, 201);
      branchAId = bA.json.data.branch._id;

      const bB = await api(baseUrl, '/api/branches', {
        method: 'POST',
        token: owner1Token,
        body: { name: 'Branch Beta', code: 'BETA', city: 'Udaipur' },
      });
      assert.equal(bB.status, 201);
      branchBId = bB.json.data.branch._id;

      // Mark Branch B unpublished
      const unpub = await api(baseUrl, '/api/hotel-profile', {
        method: 'PUT',
        token: owner1Token,
        headers: { 'x-branch-id': branchBId },
        body: { isPublished: false },
      });
      assert.equal(unpub.status, 200);

      // Staff A (Branch Manager assigned ONLY to Branch A) & Staff B (Receptionist assigned ONLY to Branch B)
      const sA = await api(baseUrl, '/api/staff', {
        method: 'POST',
        token: owner1Token,
        body: {
          name: 'BM Alpha',
          email: 'bma@sec.test',
          password: 'Password@123',
          roleId: roleMap.get('BRANCH_MANAGER'),
          branchIds: [branchAId],
        },
      });
      assert.equal(sA.status, 201);
      bmAMembershipId = sA.json.data.staff._id;

      const sB = await api(baseUrl, '/api/staff', {
        method: 'POST',
        token: owner1Token,
        body: {
          name: 'Rec Beta',
          email: 'recb@sec.test',
          password: 'Password@123',
          roleId: roleMap.get('RECEPTIONIST'),
          branchIds: [branchBId],
        },
      });
      assert.equal(sB.status, 201);
      staffBMembershipId = sB.json.data.staff._id;

      const bmLogin = await api(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'bma@sec.test', password: 'Password@123' },
      });
      bmAToken = bmLogin.json.data.accessToken;

      // Categories & Rooms in Branch A and Branch B
      const cA = await api(baseUrl, '/api/room-categories', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: { name: 'Alpha Deluxe', basePrice: 2500, maxOccupancy: 2 },
      });
      catAId = cA.json.data.category._id;

      const cB = await api(baseUrl, '/api/room-categories', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchBId },
        body: { name: 'Beta Suite', basePrice: 4000, maxOccupancy: 2 },
      });
      catBId = cB.json.data.category._id;

      await api(baseUrl, '/api/rooms', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: { categoryId: catAId, roomNumber: '101' },
      });
      await api(baseUrl, '/api/rooms', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchBId },
        body: { categoryId: catBId, roomNumber: '201' },
      });

      // Guests: Guest A (Branch A), Guest B (Branch B), Returning Guest (bookings in both A & B)
      const gA = await api(baseUrl, '/api/guests', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: { name: 'Guest Alpha', phone: '9111111111', email: 'ga@sec.test' },
      });
      assert.equal(gA.status, 201);
      guestAId = gA.json.data.guest._id;

      const gB = await api(baseUrl, '/api/guests', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchBId },
        body: { name: 'Guest Beta', phone: '9222222222', email: 'gb@sec.test' },
      });
      assert.equal(gB.status, 201);
      guestBId = gB.json.data.guest._id;

      const gRet = await api(baseUrl, '/api/guests', {
        method: 'POST',
        token: owner1Token,
        body: { name: 'Returning VIP', phone: '9333333333', email: 'ret@sec.test' },
      });
      assert.equal(gRet.status, 201);
      returningGuestId = gRet.json.data.guest._id;

      // Returning Guest books in Branch A and Branch B
      const bkA = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: {
          checkIn: '2027-02-10',
          checkOut: '2027-02-12',
          categoryId: catAId,
          guestId: returningGuestId,
        },
      });
      assert.equal(bkA.status, 201);
      bookingAId = bkA.json.data.booking._id;

      const bkB = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchBId },
        body: {
          checkIn: '2027-02-15',
          checkOut: '2027-02-17',
          categoryId: catBId,
          guestId: returningGuestId,
        },
      });
      assert.equal(bkB.status, 201);

      // Notifications: Branch A, Branch B, and Tenant-level (propertyId: null)
      const tNotif = await Notification.create({
        tenantId: tenant1Id,
        propertyId: null,
        eventType: 'TENANT_BILLING',
        title: 'Tenant Billing Notice',
        message: 'Owner-only tenant notice',
      });
      tenantLevelNotifId = tNotif._id.toString();

      const notifsRes = await api(baseUrl, '/api/notifications', { token: owner1Token });
      const allNotifs = notifsRes.json.data.notifications;
      notifAId = allNotifs.find((n) => n.propertyId?.toString() === branchAId)._id;
      notifBId = allNotifs.find((n) => n.propertyId?.toString() === branchBId)._id;
    }),

    testCase('1. Subscription Privilege Escalation Prevention', async () => {
      // Tenant Owner cannot create a subscription directly
      const createRes = await api(baseUrl, '/api/subscriptions', {
        method: 'POST',
        token: owner1Token,
        body: { tenantId: tenant1Id, planId: enterprisePlanId },
      });
      assert.equal(createRes.status, 403);

      // Tenant Owner cannot upgrade own subscription directly
      const upgradeRes = await api(baseUrl, `/api/subscriptions/${tenant1SubId}`, {
        method: 'PUT',
        token: owner1Token,
        body: { planId: enterprisePlanId },
      });
      assert.equal(upgradeRes.status, 403);

      // Tenant Owner can view own subscription but not Tenant 2's subscription
      const ownView = await api(baseUrl, `/api/subscriptions/${tenant1SubId}`, { token: owner1Token });
      assert.equal(ownView.status, 200);

      const otherView = await api(baseUrl, `/api/subscriptions/${tenant2SubId}`, { token: owner1Token });
      assert.equal(otherView.status, 403);

      // Super Admin can upgrade Tenant 1 subscription
      const saUpgrade = await api(baseUrl, `/api/subscriptions/${tenant1SubId}`, {
        method: 'PUT',
        token: superAdminToken,
        body: { planId: enterprisePlanId },
      });
      assert.equal(saUpgrade.status, 200);
      assert.equal(saUpgrade.json.data.subscription.planId.planName, 'Enterprise');
    }),

    testCase('2. Branch Deactivation Permissions Enforced', async () => {
      // Branch Manager cannot modify branch status via hotel-profile
      const hpStatus = await api(baseUrl, '/api/hotel-profile', {
        method: 'PUT',
        token: bmAToken,
        headers: { 'x-branch-id': branchAId },
        body: { status: 'INACTIVE' },
      });
      assert.equal(hpStatus.status, 403);

      // Branch Manager cannot deactivate branch via PUT /api/branches/:id or PATCH /:id/status
      const putBranchStatus = await api(baseUrl, `/api/branches/${branchAId}`, {
        method: 'PUT',
        token: bmAToken,
        body: { status: 'INACTIVE' },
      });
      assert.equal(putBranchStatus.status, 403);

      const patchBranchStatus = await api(baseUrl, `/api/branches/${branchAId}/status`, {
        method: 'PATCH',
        token: bmAToken,
        body: { status: 'INACTIVE' },
      });
      assert.equal(patchBranchStatus.status, 403);

      // Branch Manager CAN still update normal hotel-profile fields and branch name
      const hpOk = await api(baseUrl, '/api/hotel-profile', {
        method: 'PUT',
        token: bmAToken,
        headers: { 'x-branch-id': branchAId },
        body: { hotelName: 'Alpha Heritage Palace' },
      });
      assert.equal(hpOk.status, 200);

      // Tenant Owner (holding branch.delete) CAN deactivate and reactivate branch via PATCH /:id/status
      const deactivateOk = await api(baseUrl, `/api/branches/${branchAId}/status`, {
        method: 'PATCH',
        token: owner1Token,
        body: { status: 'INACTIVE' },
      });
      assert.equal(deactivateOk.status, 200);
      assert.equal(deactivateOk.json.data.branch.status, 'INACTIVE');

      // Reactivate Branch A for subsequent tests
      const reactivateOk = await api(baseUrl, `/api/branches/${branchAId}/status`, {
        method: 'PATCH',
        token: owner1Token,
        body: { status: 'ACTIVE' },
      });
      assert.equal(reactivateOk.status, 200);
    }),

    testCase('3a. Branch-Level Isolation: Staff Listing, Details, Updates & Assignments', async () => {
      // BM Alpha lists staff -> only Branch A staff (not Staff Beta)
      const listRes = await api(baseUrl, '/api/staff', { token: bmAToken });
      assert.equal(listRes.status, 200);
      const ids = listRes.json.data.staff.map((s) => s._id);
      assert.ok(ids.includes(bmAMembershipId));
      assert.ok(!ids.includes(staffBMembershipId));

      // BM Alpha cannot view, update, deactivate, or assign Staff Beta
      assert.equal((await api(baseUrl, `/api/staff/${staffBMembershipId}`, { token: bmAToken })).status, 403);
      assert.equal(
        (await api(baseUrl, `/api/staff/${staffBMembershipId}`, {
          method: 'PUT',
          token: bmAToken,
          body: { name: 'Hacked' },
        })).status,
        403
      );
      assert.equal(
        (await api(baseUrl, `/api/staff/${staffBMembershipId}/status`, {
          method: 'PATCH',
          token: bmAToken,
          body: { status: 'INACTIVE' },
        })).status,
        403
      );
      assert.equal(
        (await api(baseUrl, `/api/staff/${bmAMembershipId}/branch-assignments`, {
          method: 'POST',
          token: bmAToken,
          body: { propertyId: branchBId },
        })).status,
        403
      );

      // Cross-tenant staff isolation
      assert.equal((await api(baseUrl, `/api/staff/${bmAMembershipId}`, { token: owner2Token })).status, 404);
    }),

    testCase('3b. Branch-Level Isolation: Guests & Guest Bookings', async () => {
      // BM Alpha lists guests -> sees Guest Alpha and Returning VIP, NOT Guest Beta
      const listRes = await api(baseUrl, '/api/guests', { token: bmAToken });
      assert.equal(listRes.status, 200);
      const guestIds = listRes.json.data.guests.map((g) => g._id);
      assert.ok(guestIds.includes(guestAId));
      assert.ok(guestIds.includes(returningGuestId));
      assert.ok(!guestIds.includes(guestBId));

      // BM Alpha cannot view, update, deactivate, or view bookings of Guest Beta
      assert.equal((await api(baseUrl, `/api/guests/${guestBId}`, { token: bmAToken })).status, 403);
      assert.equal(
        (await api(baseUrl, `/api/guests/${guestBId}`, {
          method: 'PUT',
          token: bmAToken,
          body: { notes: 'Should fail' },
        })).status,
        403
      );
      assert.equal(
        (await api(baseUrl, `/api/guests/${guestBId}/status`, {
          method: 'PATCH',
          token: bmAToken,
          body: { status: 'INACTIVE' },
        })).status,
        403
      );
      assert.equal((await api(baseUrl, `/api/guests/${guestBId}/bookings`, { token: bmAToken })).status, 403);

      // Returning VIP bookings viewed by BM Alpha show ONLY Branch A booking (not Branch B!)
      const retBookings = await api(baseUrl, `/api/guests/${returningGuestId}/bookings`, { token: bmAToken });
      assert.equal(retBookings.status, 200);
      assert.equal(retBookings.json.data.bookings.length, 1);
      assert.equal(retBookings.json.data.bookings[0].propertyId._id, branchAId);
    }),

    testCase('3c. Branch-Level Isolation: Notifications Read & Mark-All-Read', async () => {
      // BM Alpha sees only Branch A notifications
      const listRes = await api(baseUrl, '/api/notifications', { token: bmAToken });
      assert.equal(listRes.status, 200);
      const nIds = listRes.json.data.notifications.map((n) => n._id);
      assert.ok(nIds.includes(notifAId));
      assert.ok(!nIds.includes(notifBId));
      assert.ok(!nIds.includes(tenantLevelNotifId));

      // BM Alpha cannot mark Branch B or tenant-level notification as read
      assert.equal(
        (await api(baseUrl, `/api/notifications/${notifBId}/read`, { method: 'PATCH', token: bmAToken })).status,
        403
      );
      assert.equal(
        (await api(baseUrl, `/api/notifications/${tenantLevelNotifId}/read`, { method: 'PATCH', token: bmAToken })).status,
        403
      );
      assert.equal(
        (await api(baseUrl, `/api/notifications/read-all?propertyId=${branchBId}`, {
          method: 'PATCH',
          token: bmAToken,
        })).status,
        403
      );

      // BM Alpha marks-all-read -> marks Branch A read, leaves Branch B & tenant-level unread
      const markAll = await api(baseUrl, '/api/notifications/read-all', {
        method: 'PATCH',
        token: bmAToken,
      });
      assert.equal(markAll.status, 200);

      const notifBDoc = await Notification.findById(notifBId).lean();
      const tenantNotifDoc = await Notification.findById(tenantLevelNotifId).lean();
      const notifADoc = await Notification.findById(notifAId).lean();
      assert.equal(notifADoc.isRead, true);
      assert.equal(notifBDoc.isRead, false);
      assert.equal(tenantNotifDoc.isRead, false);
    }),

    testCase('4. Customer Cannot Book Unpublished Properties', async () => {
      await api(baseUrl, '/api/auth/register', {
        method: 'POST',
        body: { name: 'Public Guest', email: 'cust@sec.test', password: 'Password@123', phone: '9444444444' },
      });
      const cLogin = await api(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'cust@sec.test', password: 'Password@123' },
      });
      customerToken = cLogin.json.data.accessToken;

      // Branch B is unpublished -> booking blocked with 403
      const blockedBooking = await api(baseUrl, '/api/customer/bookings', {
        method: 'POST',
        token: customerToken,
        body: {
          propertyId: branchBId,
          checkIn: '2027-03-01',
          checkOut: '2027-03-03',
          categoryId: catBId,
          numberOfRooms: 1,
        },
      });
      assert.equal(blockedBooking.status, 403);

      // Publish Branch B -> now customer booking succeeds
      await api(baseUrl, '/api/hotel-profile', {
        method: 'PUT',
        token: owner1Token,
        headers: { 'x-branch-id': branchBId },
        body: {
          hotelName: 'Sec Branch B Hotel',
          email: 'branchb@sec.test',
          phone: '9876500002',
          address: '456 Sec Road',
          city: 'Mumbai',
          isPublished: true,
        },
      });

      const okBooking = await api(baseUrl, '/api/customer/bookings', {
        method: 'POST',
        token: customerToken,
        body: {
          propertyId: branchBId,
          checkIn: '2027-03-01',
          checkOut: '2027-03-03',
          categoryId: catBId,
          numberOfRooms: 1,
        },
      });
      assert.equal(okBooking.status, 201);
    }),

    testCase('5. Booking Cancellation Blocked via Generic Status Endpoint', async () => {
      const directCancel = await api(baseUrl, `/api/bookings/${bookingAId}/status`, {
        method: 'PATCH',
        token: bmAToken,
        body: { status: 'CANCELLED' },
      });
      assert.equal(directCancel.status, 400);

      // Dedicated cancellation endpoint captures reason and emits notification
      const properCancel = await api(baseUrl, `/api/bookings/${bookingAId}/cancel`, {
        method: 'POST',
        token: bmAToken,
        body: { reason: 'Guest rescheduled trip' },
      });
      assert.equal(properCancel.status, 200);
      assert.equal(properCancel.json.data.booking.bookingStatus, 'CANCELLED');
      assert.equal(properCancel.json.data.booking.cancellationReason, 'Guest rescheduled trip');

      const cancelNotif = await Notification.findOne({
        entityId: bookingAId,
        eventType: 'BOOKING_CANCELLED',
      }).lean();
      assert.ok(cancelNotif);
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
  console.log(`\nPhase G Security Summary: ${results.length - failed.length}/${results.length} test groups passed.`);
  if (failed.length > 0) {
    process.exit(1);
  }
}

runPhaseGTests().catch(async (err) => {
  console.error(`[PHASE G TEST ERROR] ${err.message}`);
  await disconnectDatabase();
  process.exit(1);
});
