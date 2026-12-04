import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { AuditLog, Booking, Property, Role, Room } from '../models/index.js';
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

async function runPhaseITests() {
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
  let tenant1Id;
  let owner1Token;
  let owner2Token;
  let branchAId;
  let branchBId;
  let branch2AId;
  let catStandardId;
  let catSuiteId;
  let catSingleId;
  let room101Id;
  let room102Id;
  let room103Id;
  let room201Id;
  let roomB1Id;
  let customerToken;
  let couponCode = 'PHASEI10';

  const suite = [
    testCase('Setup: Tenants, Enterprise Subscriptions, Branches, Categories, Rooms & Coupon', async () => {
      const saLogin = await api(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: {
          email: process.env.SUPER_ADMIN_EMAIL || 'superadmin@hotelplatform.com',
          password: process.env.SUPER_ADMIN_PASSWORD || 'SuperAdmin@123',
        },
      });
      assert.equal(saLogin.status, 200);
      superAdminToken = saLogin.json.data.accessToken;

      const s1 = await api(baseUrl, '/api/auth/signup', {
        method: 'POST',
        body: {
          tenantName: 'Phase I Resorts',
          name: 'Phase I Owner',
          email: 'owner1@phasei.test',
          password: 'Password@123',
          phone: '9876501111',
        },
      });
      assert.equal(s1.status, 201);
      tenant1Id = s1.json.data.tenant._id;
      owner1Token = (
        await api(baseUrl, '/api/auth/login', {
          method: 'POST',
          body: { email: 'owner1@phasei.test', password: 'Password@123' },
        })
      ).json.data.accessToken;

      const s2 = await api(baseUrl, '/api/auth/signup', {
        method: 'POST',
        body: {
          tenantName: 'Other Tenant Hotels',
          name: 'Owner Two',
          email: 'owner2@phasei.test',
          password: 'Password@123',
          phone: '9876502222',
        },
      });
      assert.equal(s2.status, 201);
      const tenant2Id = s2.json.data.tenant._id;
      owner2Token = (
        await api(baseUrl, '/api/auth/login', {
          method: 'POST',
          body: { email: 'owner2@phasei.test', password: 'Password@123' },
        })
      ).json.data.accessToken;

      const plansRes = await api(baseUrl, '/api/plans', { token: owner1Token });
      const enterprisePlan = plansRes.json.data.plans.find((p) => p.code === 'ENTERPRISE');

      for (const tid of [tenant1Id, tenant2Id]) {
        const sub = await api(baseUrl, '/api/subscriptions', {
          method: 'POST',
          token: superAdminToken,
          body: { tenantId: tid, planId: enterprisePlan._id, billingCycle: 'MONTHLY' },
        });
        assert.equal(sub.status, 201);
      }

      // New branches MUST default to isPublished: false (I5)
      const brA = await api(baseUrl, '/api/branches', {
        method: 'POST',
        token: owner1Token,
        body: { name: 'Alpha Main', code: 'ALPH', city: 'Jaipur' },
      });
      assert.equal(brA.status, 201);
      assert.equal(brA.json.data.branch.isPublished, false);
      branchAId = brA.json.data.branch._id;

      const brB = await api(baseUrl, '/api/branches', {
        method: 'POST',
        token: owner1Token,
        body: { name: 'Beta Side', code: 'BETA', city: 'Udaipur' },
      });
      assert.equal(brB.status, 201);
      assert.equal(brB.json.data.branch.isPublished, false);
      branchBId = brB.json.data.branch._id;

      const br2A = await api(baseUrl, '/api/branches', {
        method: 'POST',
        token: owner2Token,
        body: { name: 'Other Hotel', code: 'OTHR', city: 'Delhi' },
      });
      assert.equal(br2A.status, 201);
      branch2AId = br2A.json.data.branch._id;

      catStandardId = (
        await api(baseUrl, '/api/room-categories', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchAId },
          body: { name: 'Deluxe Double', basePrice: 2000, maxOccupancy: 2 },
        })
      ).json.data.category._id;

      catSuiteId = (
        await api(baseUrl, '/api/room-categories', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchAId },
          body: { name: 'Royal Suite', basePrice: 4000, maxOccupancy: 4 },
        })
      ).json.data.category._id;

      catSingleId = (
        await api(baseUrl, '/api/room-categories', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchAId },
          body: { name: 'Solo Pod', basePrice: 1200, maxOccupancy: 1 },
        })
      ).json.data.category._id;

      // Room 101 has priceOverride 3500 vs basePrice 2000 (I1 test)
      room101Id = (
        await api(baseUrl, '/api/rooms', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchAId },
          body: { categoryId: catStandardId, roomNumber: '101', floor: '1', priceOverride: 3500 },
        })
      ).json.data.room._id;

      // Room 102 has no priceOverride (uses basePrice 2000)
      room102Id = (
        await api(baseUrl, '/api/rooms', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchAId },
          body: { categoryId: catStandardId, roomNumber: '102', floor: '1' },
        })
      ).json.data.room._id;

      // Room 103 in Solo Pod (maxOccupancy: 1)
      room103Id = (
        await api(baseUrl, '/api/rooms', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchAId },
          body: { categoryId: catSingleId, roomNumber: '103', floor: '1' },
        })
      ).json.data.room._id;

      // Room 201 in Royal Suite (4000, maxOccupancy: 4)
      room201Id = (
        await api(baseUrl, '/api/rooms', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchAId },
          body: { categoryId: catSuiteId, roomNumber: '201', floor: '2' },
        })
      ).json.data.room._id;

      // Room in Branch B
      const catBId = (
        await api(baseUrl, '/api/room-categories', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchBId },
          body: { name: 'Lake View', basePrice: 2500, maxOccupancy: 2 },
        })
      ).json.data.category._id;
      roomB1Id = (
        await api(baseUrl, '/api/rooms', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchBId },
          body: { categoryId: catBId, roomNumber: 'B1', floor: '1' },
        })
      ).json.data.room._id;

      // Seasonal +20% RateRule for Deluxe Double during 2027-06-01..2027-06-30
      const rr = await api(baseUrl, '/api/rates/rules', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: {
          categoryId: catStandardId,
          name: 'Summer Peak',
          rateType: 'PERCENTAGE',
          price: 20,
          startDate: '2027-06-01',
          endDate: '2027-06-30',
          priority: 10,
        },
      });
      assert.equal(rr.status, 201);

      // 10% Coupon with minBookingAmount 3000
      const cp = await api(baseUrl, '/api/coupons', {
        method: 'POST',
        token: owner1Token,
        body: {
          code: couponCode,
          discountType: 'PERCENTAGE',
          discountValue: 10,
          minimumBookingAmount: 3000,
          validFrom: '2026-01-01',
          validUntil: '2028-12-31',
        },
      });
      assert.equal(cp.status, 201);

      // Register & login customer
      await api(baseUrl, '/api/customer/register', {
        method: 'POST',
        body: {
          name: 'Customer Priya',
          email: 'priya@phasei.test',
          password: 'Password@123',
          phone: '9888888888',
        },
      });
      customerToken = (
        await api(baseUrl, '/api/auth/login', {
          method: 'POST',
          body: { email: 'priya@phasei.test', password: 'Password@123' },
        })
      ).json.data.accessToken;
    }),

    testCase('I5: Publishing validation, unpublished isolation & NO tenantId in public endpoints', async () => {
      // Branch A starts unpublished -> excluded from public discovery, slug, availability, services, categories
      const pubListBefore = await api(baseUrl, '/api/public/hotels');
      assert.equal(pubListBefore.status, 200);
      assert.equal(
        pubListBefore.json.data.hotels.some((h) => h._id === branchAId),
        false
      );

      const unpubAvail = await api(
        baseUrl,
        `/api/public/hotels/${branchAId}/availability?checkIn=2027-06-05&checkOut=2027-06-07`
      );
      assert.equal(unpubAvail.status, 404);

      const unpubCustBook = await api(baseUrl, '/api/customer/bookings', {
        method: 'POST',
        token: customerToken,
        body: {
          propertyId: branchAId,
          checkIn: '2027-06-05',
          checkOut: '2027-06-07',
          categoryId: catStandardId,
        },
      });
      assert.equal(unpubCustBook.status, 403);

      // Cannot publish when missing required fields (hotelName, email, phone, address, city)
      const badPublish = await api(baseUrl, '/api/hotel-profile', {
        method: 'PUT',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: { hotelName: 'Phase I Palace', isPublished: true },
      });
      assert.equal(badPublish.status, 400);

      // Publish Branch A with complete required fields
      const okPublish = await api(baseUrl, '/api/hotel-profile', {
        method: 'PUT',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: {
          hotelName: 'Phase I Palace Jaipur',
          slug: 'phase-i-palace-jaipur',
          email: 'hello@phaseipalace.test',
          phone: '9829099999',
          address: '100 MI Road',
          city: 'Jaipur',
          isPublished: true,
        },
      });
      assert.equal(okPublish.status, 200);
      assert.equal(okPublish.json.data.profile.isPublished, true);

      // Public hotel list and slug detail must expose hotel WITHOUT tenantId
      const pubListAfter = await api(baseUrl, '/api/public/hotels');
      assert.equal(pubListAfter.status, 200);
      const foundInList = pubListAfter.json.data.hotels.find((h) => h._id === branchAId);
      assert.ok(foundInList);
      assert.equal(foundInList.tenantId, undefined);

      const pubSlug = await api(baseUrl, '/api/public/hotels/slug/phase-i-palace-jaipur');
      assert.equal(pubSlug.status, 200);
      assert.equal(pubSlug.json.data.hotel._id, branchAId);
      assert.equal(pubSlug.json.data.hotel.tenantId, undefined);

      const pubCats = await api(baseUrl, `/api/public/hotels/${branchAId}/categories`);
      assert.equal(pubCats.status, 200);
      assert.equal(pubCats.json.data.categories[0].tenantId, undefined);

      const pubServs = await api(baseUrl, `/api/public/hotels/${branchAId}/services`);
      assert.equal(pubServs.status, 200);

      // Temporarily unpublish and re-publish verify toggle
      await api(baseUrl, '/api/hotel-profile', {
        method: 'PUT',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: { isPublished: false },
      });
      const slugHidden = await api(baseUrl, '/api/public/hotels/slug/phase-i-palace-jaipur');
      assert.equal(slugHidden.status, 404);

      await api(baseUrl, '/api/hotel-profile', {
        method: 'PUT',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: { isPublished: true },
      });
    }),

    testCase('I1: Availability & Booking pricing consistency with priceOverride and RateRules', async () => {
      // 2027-06-05 .. 2027-06-07 (2 nights) during Summer Peak (+20%)
      // Room 101: override 3500 * 1.2 = 4200/night -> 8400 total
      // Room 102: base 2000 * 1.2 = 2400/night -> 4800 total
      const avail = await api(
        baseUrl,
        `/api/public/hotels/${branchAId}/availability?checkIn=2027-06-05&checkOut=2027-06-07`
      );
      assert.equal(avail.status, 200);
      const stdCat = avail.json.data.categories.find(
        (c) => c.category._id.toString() === catStandardId
      );
      assert.ok(stdCat);

      const r101Avail = stdCat.availableRooms.find((r) => r._id.toString() === room101Id);
      const r102Avail = stdCat.availableRooms.find((r) => r._id.toString() === room102Id);
      assert.equal(r101Avail.effectiveBasePrice, 3500);
      assert.equal(r101Avail.averageNightlyRate, 4200);
      assert.equal(r101Avail.stayTotal, 8400);
      assert.equal(r102Avail.effectiveBasePrice, 2000);
      assert.equal(r102Avail.averageNightlyRate, 2400);
      assert.equal(r102Avail.stayTotal, 4800);
      assert.equal(stdCat.minStayTotal, 4800);
      assert.equal(stdCat.maxStayTotal, 8400);

      // Admin staff availability check matches public pricing 100%
      const staffAvail = await api(
        baseUrl,
        `/api/bookings/availability?checkIn=2027-06-05&checkOut=2027-06-07`,
        { token: owner1Token, headers: { 'x-branch-id': branchAId } }
      );
      assert.equal(staffAvail.status, 200);
      const staffStdCat = staffAvail.json.data.categories.find(
        (c) => c.category._id.toString() === catStandardId
      );
      assert.equal(
        staffStdCat.availableRooms.find((r) => r._id.toString() === room101Id).stayTotal,
        8400
      );

      // Booking Room 101 must produce exact subtotal 8400 matching availability
      const bk1 = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: {
          checkIn: '2027-06-05',
          checkOut: '2027-06-07',
          roomIds: [room101Id],
          adults: 2,
          couponCode,
          guest: { name: 'I1 Guest', phone: '9800001101' },
        },
      });
      assert.equal(bk1.status, 201);
      assert.equal(bk1.json.data.booking.subtotal, 8400);
      assert.equal(bk1.json.data.booking.discountAmount, 840);

      // Room 101 is now RESERVED (I4), while still available for non-overlapping dates (2027-06-10..12)
      const r101Doc = await Room.findById(room101Id).lean();
      assert.equal(r101Doc.status, 'RESERVED');

      const futureAvail = await api(
        baseUrl,
        `/api/public/hotels/${branchAId}/availability?checkIn=2027-06-10&checkOut=2027-06-12`
      );
      assert.equal(futureAvail.status, 200);
      const futureStd = futureAvail.json.data.categories.find(
        (c) => c.category._id.toString() === catStandardId
      );
      assert.ok(futureStd.availableRooms.some((r) => r._id.toString() === room101Id));
    }),

    testCase('I2: Booking date modification, room reallocation, conflict & folio/audit sync', async () => {
      // Create booking on Room 102 for 2027-07-01..2027-07-03 (base 2000 * 2 = 4000) with coupon
      const bkCreate = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: {
          checkIn: '2027-07-01',
          checkOut: '2027-07-03',
          roomIds: [room102Id],
          adults: 2,
          couponCode,
          guest: { name: 'I2 Modifier', phone: '9800001201' },
        },
      });
      assert.equal(bkCreate.status, 201);
      const bookingId = bkCreate.json.data.booking._id;
      assert.equal(bkCreate.json.data.booking.subtotal, 4000);
      assert.equal(bkCreate.json.data.booking.discountAmount, 400);

      // Blocking conflict: Room 201 booked by another guest for 2027-07-02..2027-07-04
      const conflictBk = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: {
          checkIn: '2027-07-02',
          checkOut: '2027-07-04',
          roomIds: [room201Id],
          adults: 2,
          guest: { name: 'Occupant 201', phone: '9800001202' },
        },
      });
      assert.equal(conflictBk.status, 201);

      // Attempting to reallocate bookingId to occupied-on-date Room 201 -> 409 Conflict
      const badOverlap = await api(baseUrl, `/api/bookings/${bookingId}`, {
        method: 'PUT',
        token: owner1Token,
        body: {
          checkIn: '2027-07-01',
          checkOut: '2027-07-03',
          roomIds: [room201Id],
        },
      });
      assert.equal(badOverlap.status, 409);

      // Attempting to reallocate to Room 103 (Solo Pod, maxOccupancy 1) with 2 adults -> 400
      const badOcc = await api(baseUrl, `/api/bookings/${bookingId}`, {
        method: 'PUT',
        token: owner1Token,
        body: {
          roomIds: [room103Id],
        },
      });
      assert.equal(badOcc.status, 400);

      // Attempting cross-branch room reallocation (roomB1Id in Branch B) -> 404
      const badBranch = await api(baseUrl, `/api/bookings/${bookingId}`, {
        method: 'PUT',
        token: owner1Token,
        body: {
          roomIds: [roomB1Id],
        },
      });
      assert.equal(badBranch.status, 404);

      // Valid modification: extend 2027-07-10..2027-07-13 (3 nights) and reallocate to Room 201 (4000/night)
      // Free dates for Room 201, subtotal = 12000, coupon 10% = 1200, taxable = 10800, 12% GST = 1296, total = 12096
      const modOk = await api(baseUrl, `/api/bookings/${bookingId}`, {
        method: 'PUT',
        token: owner1Token,
        body: {
          checkIn: '2027-07-10',
          checkOut: '2027-07-13',
          roomIds: [room201Id],
        },
      });
      assert.equal(modOk.status, 200);
      assert.equal(modOk.json.data.booking.subtotal, 12000);
      assert.equal(modOk.json.data.booking.discountAmount, 1200);
      assert.equal(modOk.json.data.booking.taxAmount, 1296);
      assert.equal(modOk.json.data.booking.totalAmount, 12096);

      // Verify Room 102 reverted to AVAILABLE & Folio matches new totalAmount (12096)
      const r102After = await Room.findById(room102Id).lean();
      assert.equal(r102After.status, 'AVAILABLE');

      const folioRes = await api(baseUrl, `/api/bookings/${bookingId}/folio`, { token: owner1Token });
      assert.equal(folioRes.status, 200);
      assert.equal(folioRes.json.data.folio.totalCharges, 12096);
      assert.equal(folioRes.json.data.folio.balanceDue, 12096);

      // Verify AuditLog captured previous and updated snapshot
      const audit = await AuditLog.findOne({
        entityId: bookingId,
        action: 'BOOKING_UPDATED',
      })
        .sort({ createdAt: -1 })
        .lean();
      assert.ok(audit);
      assert.equal(audit.metadata.previous.totalAmount, 4032);
      assert.equal(audit.metadata.current.totalAmount, 12096);
    }),

    testCase('I3: Frontdesk Room Reallocation During Check-in & Validation', async () => {
      // Create Booking on Room 102 for 2027-08-01..2027-08-03
      const bk = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: {
          checkIn: '2027-08-01',
          checkOut: '2027-08-03',
          roomIds: [room102Id],
          adults: 2,
          guest: { name: 'I3 Frontdesk Guest', phone: '9800001301' },
        },
      });
      assert.equal(bk.status, 201);
      const bkId = bk.json.data.booking._id;

      // Put Room 201 into CLEANING via a PENDING Housekeeping task, and verify check-in reallocation rejects it!
      const badTask = await api(baseUrl, '/api/housekeeping/tasks', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: { roomId: room201Id, taskType: 'DEEP_CLEAN' },
      });
      assert.equal(badTask.status, 201);
      const hkId = badTask.json.data.task._id;

      const blockedReallocHk = await api(baseUrl, `/api/frontdesk/${bkId}/check-in`, {
        method: 'POST',
        token: owner1Token,
        body: { reallocateRooms: [{ fromRoomId: room102Id, toRoomId: room201Id }] },
      });
      assert.equal(blockedReallocHk.status, 409);

      // Also check occupancy limit at check-in reallocation (Room 103 has maxOccupancy 1, booking has 2 adults)
      const blockedOcc = await api(baseUrl, `/api/frontdesk/${bkId}/check-in`, {
        method: 'POST',
        token: owner1Token,
        body: { roomIds: [room103Id] },
      });
      assert.equal(blockedOcc.status, 400);

      // Complete housekeeping inspection on Room 201 -> now valid alternate room!
      const hkDone = await api(baseUrl, `/api/housekeeping/tasks/${hkId}/status`, {
        method: 'PATCH',
        token: owner1Token,
        body: { status: 'COMPLETED', inspectionPassed: true },
      });
      assert.equal(hkDone.status, 200);

      // Succeeds reallocating Room 102 -> Room 201 at check-in!
      const ciRealloc = await api(baseUrl, `/api/frontdesk/${bkId}/check-in`, {
        method: 'POST',
        token: owner1Token,
        body: { reallocateRooms: [{ fromRoomId: room102Id, toRoomId: room201Id }] },
      });
      assert.equal(ciRealloc.status, 200);
      assert.equal(ciRealloc.json.data.booking.bookingStatus, 'CHECKED_IN');
      assert.equal(ciRealloc.json.data.rooms[0]._id.toString(), room201Id);
      assert.equal(ciRealloc.json.data.rooms[0].status, 'OCCUPIED');
      assert.equal(ciRealloc.json.data.booking.subtotal, 8000); // 2 nights * 4000 Suite

      // Old Room 102 is no longer OCCUPIED and no longer reserved by bkId
      const r102State = await Room.findById(room102Id).lean();
      assert.notEqual(r102State.status, 'OCCUPIED');

      // AuditLog records both originalRoomIds/originalRooms and allocatedRoomIds/rooms
      const ciAudit = await AuditLog.findOne({
        entityId: bkId,
        action: 'FRONTDESK_CHECK_IN',
      })
        .sort({ createdAt: -1 })
        .lean();
      assert.ok(ciAudit);
      assert.equal(ciAudit.metadata.reallocated, true);
      assert.equal(ciAudit.metadata.originalRoomIds[0], room102Id);
      assert.equal(ciAudit.metadata.allocatedRoomIds[0], room201Id);
      assert.deepEqual(ciAudit.metadata.originalRooms, ['102']);
      assert.deepEqual(ciAudit.metadata.rooms, ['201']);

      // Trying to modify a CHECKED_IN booking via PUT /api/bookings/:id must be rejected (I2)
      const modCheckedIn = await api(baseUrl, `/api/bookings/${bkId}`, {
        method: 'PUT',
        token: owner1Token,
        body: { checkOut: '2027-08-05' },
      });
      assert.equal(modCheckedIn.status, 400);

      // Cannot manually flip OCCUPIED Room 201 back to AVAILABLE (I4)
      const badManualAvail = await api(baseUrl, `/api/rooms/${room201Id}/status`, {
        method: 'PATCH',
        token: owner1Token,
        body: { status: 'AVAILABLE' },
      });
      assert.equal(badManualAvail.status, 400);
    }),

    testCase('I4: Room status lifecycle, manual transition rules & cancellation revert', async () => {
      // PENDING booking leaves Room 103 AVAILABLE until CONFIRMED
      const pendBk = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: {
          checkIn: '2027-09-01',
          checkOut: '2027-09-02',
          roomIds: [room103Id],
          bookingStatus: 'PENDING',
          adults: 1,
          guest: { name: 'Pending Lifecycle Guest', phone: '9800001401' },
        },
      });
      assert.equal(pendBk.status, 201);
      const pendId = pendBk.json.data.booking._id;
      assert.equal((await Room.findById(room103Id).lean()).status, 'AVAILABLE');

      // Confirm PENDING -> Room 103 becomes RESERVED
      const confirmRes = await api(baseUrl, `/api/bookings/${pendId}/status`, {
        method: 'PATCH',
        token: owner1Token,
        body: { status: 'CONFIRMED' },
      });
      assert.equal(confirmRes.status, 200);
      assert.equal((await Room.findById(room103Id).lean()).status, 'RESERVED');

      // Cancel booking -> Room 103 reverts to AVAILABLE
      const cancelRes = await api(baseUrl, `/api/bookings/${pendId}/cancel`, {
        method: 'POST',
        token: owner1Token,
        body: { reason: 'Change of plans' },
      });
      assert.equal(cancelRes.status, 200);
      assert.equal((await Room.findById(room103Id).lean()).status, 'AVAILABLE');

      // Cannot manually set room to OCCUPIED or RESERVED
      const toOcc = await api(baseUrl, `/api/rooms/${room103Id}/status`, {
        method: 'PATCH',
        token: owner1Token,
        body: { status: 'OCCUPIED' },
      });
      assert.equal(toOcc.status, 400);

      const toRes = await api(baseUrl, `/api/rooms/${room103Id}/status`, {
        method: 'PATCH',
        token: owner1Token,
        body: { status: 'RESERVED' },
      });
      assert.equal(toRes.status, 400);

      // Move Room 103 to CLEANING -> cannot manually jump directly to AVAILABLE (must go via housekeeping)
      const toClean = await api(baseUrl, `/api/rooms/${room103Id}/status`, {
        method: 'PATCH',
        token: owner1Token,
        body: { status: 'CLEANING' },
      });
      assert.equal(toClean.status, 200);

      const cleanToAvail = await api(baseUrl, `/api/rooms/${room103Id}/status`, {
        method: 'PATCH',
        token: owner1Token,
        body: { status: 'AVAILABLE' },
      });
      assert.equal(cleanToAvail.status, 400);

      // Maintenance block: open maintenance request blocks manual -> AVAILABLE until resolved
      const maintReq = await api(baseUrl, '/api/maintenance/requests', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: {
          roomId: room103Id,
          title: 'AC Leak',
          priority: 'HIGH',
          markRoomUnderMaintenance: true,
        },
      });
      assert.equal(maintReq.status, 201);
      const maintId = maintReq.json.data.maintenanceRequest._id;
      assert.equal((await Room.findById(room103Id).lean()).status, 'MAINTENANCE');

      const maintManualAvail = await api(baseUrl, `/api/rooms/${room103Id}/status`, {
        method: 'PATCH',
        token: owner1Token,
        body: { status: 'AVAILABLE' },
      });
      assert.equal(maintManualAvail.status, 400);

      // Complete maintenance -> Room 103 restored to AVAILABLE automatically
      const maintComplete = await api(baseUrl, `/api/maintenance/requests/${maintId}/status`, {
        method: 'PATCH',
        token: owner1Token,
        body: { status: 'COMPLETED' },
      });
      assert.equal(maintComplete.status, 200);
      assert.equal((await Room.findById(room103Id).lean()).status, 'AVAILABLE');

      // Deactivating published Branch A automatically unpublishes it (I5)
      const deact = await api(baseUrl, `/api/branches/${branchAId}`, {
        method: 'PUT',
        token: owner1Token,
        body: { status: 'INACTIVE' },
      });
      assert.equal(deact.status, 200);
      const deactivatedBranch = await Property.findById(branchAId).lean();
      assert.equal(deactivatedBranch.status, 'INACTIVE');
      assert.equal(deactivatedBranch.isPublished, false);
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
  console.log(`\nPhase I Test Summary: ${passedCount}/${results.length} passed`);
  if (passedCount !== results.length) {
    process.exit(1);
  }
}

runPhaseITests().catch(async (err) => {
  console.error('Fatal Phase I test runner error:', err);
  await disconnectDatabase().catch(() => {});
  process.exit(1);
});
