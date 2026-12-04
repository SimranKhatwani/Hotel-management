import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { FolioCharge, Guest, Role } from '../models/index.js';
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

async function runPhaseHTests() {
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
  let bmAToken;
  let catActiveAId;
  let catInactiveAId;
  let catBId;
  let room101Id;
  let room102Id;
  let room103Id;
  let roomInactiveCatId;
  let room201BId;
  let roomTenant2Id;
  let serviceId;
  let customerToken;
  let customerUserId;

  const tests = [
    testCase('Setup: Tenants, branches, categories, rooms, service & branch manager', async () => {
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
          name: 'Integrity Hotels',
          code: 'INT_T1',
          planId: enterprisePlanId,
          owner: { name: 'Owner One', email: 'owner1@h.test', password: 'Password@123' },
        },
      });
      assert.equal(t1.status, 201);
      tenant1Id = t1.json.data.tenant._id;

      const t2 = await api(baseUrl, '/api/tenants/onboard', {
        method: 'POST',
        token: superAdminToken,
        body: {
          name: 'Other Hotels',
          code: 'INT_T2',
          planId: enterprisePlanId,
          owner: { name: 'Owner Two', email: 'owner2@h.test', password: 'Password@123' },
        },
      });
      assert.equal(t2.status, 201);

      owner1Token = (
        await api(baseUrl, '/api/auth/login', {
          method: 'POST',
          body: { email: 'owner1@h.test', password: 'Password@123' },
        })
      ).json.data.accessToken;

      owner2Token = (
        await api(baseUrl, '/api/auth/login', {
          method: 'POST',
          body: { email: 'owner2@h.test', password: 'Password@123' },
        })
      ).json.data.accessToken;

      branchAId = (
        await api(baseUrl, '/api/branches', {
          method: 'POST',
          token: owner1Token,
          body: { name: 'Alpha Branch', code: 'ALPH', city: 'Jaipur' },
        })
      ).json.data.branch._id;

      const publishAlpha = await api(baseUrl, '/api/hotel-profile', {
        method: 'PUT',
        token: owner1Token,
        headers: { 'x-branch-id': branchAId },
        body: {
          hotelName: 'Alpha Heritage Hotel',
          email: 'alpha@h.test',
          phone: '9876500010',
          address: '1 Alpha Street',
          city: 'Jaipur',
          isPublished: true,
        },
      });
      assert.equal(publishAlpha.status, 200);

      branchBId = (
        await api(baseUrl, '/api/branches', {
          method: 'POST',
          token: owner1Token,
          body: { name: 'Beta Branch', code: 'BETA', city: 'Udaipur' },
        })
      ).json.data.branch._id;

      branch2AId = (
        await api(baseUrl, '/api/branches', {
          method: 'POST',
          token: owner2Token,
          body: { name: 'Tenant2 Branch', code: 'T2BR', city: 'Delhi' },
        })
      ).json.data.branch._id;

      await api(baseUrl, '/api/staff', {
        method: 'POST',
        token: owner1Token,
        body: {
          name: 'BM Alpha',
          email: 'bma@h.test',
          password: 'Password@123',
          roleId: roleMap.get('BRANCH_MANAGER'),
          branchIds: [branchAId],
        },
      });

      bmAToken = (
        await api(baseUrl, '/api/auth/login', {
          method: 'POST',
          body: { email: 'bma@h.test', password: 'Password@123' },
        })
      ).json.data.accessToken;

      catActiveAId = (
        await api(baseUrl, '/api/room-categories', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchAId },
          body: { name: 'Standard Double', basePrice: 2000, maxOccupancy: 2 },
        })
      ).json.data.category._id;

      catInactiveAId = (
        await api(baseUrl, '/api/room-categories', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchAId },
          body: { name: 'Legacy Suite', basePrice: 5000, maxOccupancy: 4 },
        })
      ).json.data.category._id;

      catBId = (
        await api(baseUrl, '/api/room-categories', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchBId },
          body: { name: 'Beta Deluxe', basePrice: 3000, maxOccupancy: 2 },
        })
      ).json.data.category._id;

      const catT2Id = (
        await api(baseUrl, '/api/room-categories', {
          method: 'POST',
          token: owner2Token,
          headers: { 'x-branch-id': branch2AId },
          body: { name: 'T2 Room', basePrice: 3000, maxOccupancy: 2 },
        })
      ).json.data.category._id;

      room101Id = (
        await api(baseUrl, '/api/rooms', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchAId },
          body: { categoryId: catActiveAId, roomNumber: '101' },
        })
      ).json.data.room._id;

      room102Id = (
        await api(baseUrl, '/api/rooms', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchAId },
          body: { categoryId: catActiveAId, roomNumber: '102' },
        })
      ).json.data.room._id;

      room103Id = (
        await api(baseUrl, '/api/rooms', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchAId },
          body: { categoryId: catActiveAId, roomNumber: '103' },
        })
      ).json.data.room._id;

      roomInactiveCatId = (
        await api(baseUrl, '/api/rooms', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchAId },
          body: { categoryId: catInactiveAId, roomNumber: '104' },
        })
      ).json.data.room._id;

      // Deactivate Legacy Suite category AFTER room creation to test H2 inactive-category guard
      await api(baseUrl, `/api/room-categories/${catInactiveAId}`, {
        method: 'PUT',
        token: owner1Token,
        body: { status: 'INACTIVE' },
      });

      room201BId = (
        await api(baseUrl, '/api/rooms', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchBId },
          body: { categoryId: catBId, roomNumber: '201' },
        })
      ).json.data.room._id;

      roomTenant2Id = (
        await api(baseUrl, '/api/rooms', {
          method: 'POST',
          token: owner2Token,
          headers: { 'x-branch-id': branch2AId },
          body: { categoryId: catT2Id, roomNumber: '301' },
        })
      ).json.data.room._id;

      serviceId = (
        await api(baseUrl, '/api/services', {
          method: 'POST',
          token: owner1Token,
          headers: { 'x-branch-id': branchAId },
          body: { name: 'Spa Session', price: 1000, chargeType: 'SPA' },
        })
      ).json.data.service._id;
    }),

    testCase('H1: Service-order 18% tax, Folio-Invoice reconciliation, partial/full payments & repeat finalization', async () => {
      // 1 night @ 2000 + 12% room GST = 2240
      const bk = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: bmAToken,
        headers: { 'x-branch-id': branchAId },
        body: {
          checkIn: '2027-04-01',
          checkOut: '2027-04-02',
          roomIds: [room101Id],
          adults: 2,
          guest: { name: 'Finance Guest', phone: '9000000001', email: 'fin@h.test' },
        },
      });
      assert.equal(bk.status, 201);
      const bookingId = bk.json.data.booking._id;
      assert.equal(bk.json.data.booking.totalAmount, 2240);

      // Service Order: 2 x 1000 = 2000 base + 18% GST (360) = 2360
      const ord = await api(baseUrl, '/api/service-orders', {
        method: 'POST',
        token: bmAToken,
        body: { bookingId, serviceId, quantity: 2 },
      });
      assert.equal(ord.status, 201);
      assert.equal(ord.json.data.serviceOrder.taxAmount, 360);
      assert.equal(ord.json.data.serviceOrder.totalAmount, 2360);

      // Expected total: 2240 + 2360 = 4600 (4000 subtotal + 600 tax)
      const folioBeforePay = await api(baseUrl, `/api/bookings/${bookingId}/folio`, { token: bmAToken });
      assert.equal(folioBeforePay.status, 200);
      assert.equal(folioBeforePay.json.data.folio.totalCharges, 4600);
      assert.equal(folioBeforePay.json.data.folio.balanceDue, 4600);

      // Partial payment of 2000 -> remaining 2600
      const partialPay = await api(baseUrl, '/api/payments', {
        method: 'POST',
        token: bmAToken,
        body: { bookingId, amount: 2000, method: 'UPI', paymentType: 'PARTIAL' },
      });
      assert.equal(partialPay.status, 201);

      // Finalize invoice while balance remains -> status MUST be FINALIZED (NOT PAID!)
      const inv1 = await api(baseUrl, '/api/invoices', {
        method: 'POST',
        token: bmAToken,
        body: { bookingId },
      });
      assert.equal(inv1.status, 201);
      assert.equal(inv1.json.data.invoice.subtotal, 4000);
      assert.equal(inv1.json.data.invoice.taxAmount, 600);
      assert.equal(inv1.json.data.invoice.grandTotal, 4600);
      assert.equal(inv1.json.data.invoice.paidAmount, 2000);
      assert.equal(inv1.json.data.invoice.balanceDue, 2600);
      assert.equal(inv1.json.data.invoice.status, 'FINALIZED');

      // Repeated finalization must NOT duplicate charges or taxes
      const inv2 = await api(baseUrl, '/api/invoices', {
        method: 'POST',
        token: bmAToken,
        body: { bookingId },
      });
      assert.equal(inv2.status, 200);
      assert.equal(inv2.json.data.invoice.grandTotal, 4600);
      const chargesCount = await FolioCharge.countDocuments({
        folioId: folioBeforePay.json.data.folio._id,
      });
      assert.equal(chargesCount, 2);

      // Settle remaining 2600 -> both Folio and Invoice automatically transition to SETTLED / PAID with 0 balanceDue
      const finalPay = await api(baseUrl, '/api/payments', {
        method: 'POST',
        token: bmAToken,
        body: { bookingId, amount: 2600, method: 'CREDIT_CARD', paymentType: 'FINAL' },
      });
      assert.equal(finalPay.status, 201);

      const [folioAfter, invAfter] = await Promise.all([
        api(baseUrl, `/api/bookings/${bookingId}/folio`, { token: bmAToken }),
        api(baseUrl, `/api/bookings/${bookingId}/invoice`, { token: bmAToken }),
      ]);
      assert.equal(folioAfter.json.data.folio.totalCharges, invAfter.json.data.invoice.grandTotal);
      assert.equal(folioAfter.json.data.folio.totalPaid, 4600);
      assert.equal(folioAfter.json.data.folio.balanceDue, 0);
      assert.equal(folioAfter.json.data.folio.status, 'SETTLED');
      assert.equal(invAfter.json.data.invoice.paidAmount, 4600);
      assert.equal(invAfter.json.data.invoice.balanceDue, 0);
      assert.equal(invAfter.json.data.invoice.status, 'PAID');
    }),

    testCase('H2: Occupancy limits, combined capacity, inactive category, cross-branch/tenant & overlap guards', async () => {
      // Exceeding occupancy on single room (maxOccupancy 2, adults 2 + children 1 = 3)
      const overSingle = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: bmAToken,
        headers: { 'x-branch-id': branchAId },
        body: {
          checkIn: '2027-04-05',
          checkOut: '2027-04-07',
          roomIds: [room102Id],
          adults: 2,
          children: 1,
          guest: { name: 'Occ Test', phone: '9000000002' },
        },
      });
      assert.equal(overSingle.status, 400);

      // Multiple rooms combined capacity: 2 rooms x 2 = 4 capacity -> 3 adults + 1 child succeeds
      const multiOk = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: bmAToken,
        headers: { 'x-branch-id': branchAId },
        body: {
          checkIn: '2027-04-05',
          checkOut: '2027-04-07',
          roomIds: [room102Id, room103Id],
          adults: 3,
          children: 1,
          guest: { name: 'Family Group', phone: '9000000003' },
        },
      });
      assert.equal(multiOk.status, 201);

      // Multiple rooms exceeding capacity (5 guests > 4 capacity)
      const multiOver = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: bmAToken,
        headers: { 'x-branch-id': branchAId },
        body: {
          checkIn: '2027-04-10',
          checkOut: '2027-04-12',
          roomIds: [room102Id, room103Id],
          adults: 4,
          children: 1,
          guest: { name: 'Too Big Group', phone: '9000000004' },
        },
      });
      assert.equal(multiOver.status, 400);

      // Explicit roomId belonging to INACTIVE category -> 400
      const inactiveCatRes = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: bmAToken,
        headers: { 'x-branch-id': branchAId },
        body: {
          checkIn: '2027-04-10',
          checkOut: '2027-04-12',
          roomIds: [roomInactiveCatId],
          adults: 1,
          guest: { name: 'Legacy Test', phone: '9000000005' },
        },
      });
      assert.equal(inactiveCatRes.status, 400);

      // Explicit roomId belonging to another property or another tenant -> 404
      assert.equal(
        (
          await api(baseUrl, '/api/bookings', {
            method: 'POST',
            token: owner1Token,
            headers: { 'x-branch-id': branchAId },
            body: {
              checkIn: '2027-04-10',
              checkOut: '2027-04-12',
              roomIds: [room201BId],
              adults: 1,
              guest: { name: 'Cross Branch', phone: '9000000006' },
            },
          })
        ).status,
        404
      );
      assert.equal(
        (
          await api(baseUrl, '/api/bookings', {
            method: 'POST',
            token: owner1Token,
            headers: { 'x-branch-id': branchAId },
            body: {
              checkIn: '2027-04-10',
              checkOut: '2027-04-12',
              roomIds: [roomTenant2Id],
              adults: 1,
              guest: { name: 'Cross Tenant', phone: '9000000007' },
            },
          })
        ).status,
        404
      );

      // Unavailable room on overlapping dates (room102 booked 2027-04-05..07) -> 409
      const overlap = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: bmAToken,
        headers: { 'x-branch-id': branchAId },
        body: {
          checkIn: '2027-04-06',
          checkOut: '2027-04-08',
          roomIds: [room102Id],
          adults: 1,
          guest: { name: 'Overlap Test', phone: '9000000008' },
        },
      });
      assert.equal(overlap.status, 409);
    }),

    testCase('H3: Booking initial status & transition lifecycle enforcement', async () => {
      // Direct CHECKED_IN / CHECKED_OUT / CANCELLED during booking creation -> 400
      for (const badStatus of ['CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW']) {
        const res = await api(baseUrl, '/api/bookings', {
          method: 'POST',
          token: bmAToken,
          headers: { 'x-branch-id': branchAId },
          body: {
            checkIn: '2027-04-15',
            checkOut: '2027-04-16',
            roomIds: [room101Id],
            bookingStatus: badStatus,
            guest: { name: 'Bad Status', phone: '9000000009' },
          },
        });
        assert.equal(res.status, 400);
      }

      // PENDING initial status succeeds -> transition PENDING -> CONFIRMED succeeds -> CONFIRMED -> PENDING rejected
      const pendingBk = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: bmAToken,
        headers: { 'x-branch-id': branchAId },
        body: {
          checkIn: '2027-04-15',
          checkOut: '2027-04-16',
          roomIds: [room101Id],
          bookingStatus: 'PENDING',
          guest: { name: 'Lifecycle Guest', phone: '9000000010' },
        },
      });
      assert.equal(pendingBk.status, 201);
      const bkId = pendingBk.json.data.booking._id;

      const confirmRes = await api(baseUrl, `/api/bookings/${bkId}/status`, {
        method: 'PATCH',
        token: bmAToken,
        body: { status: 'CONFIRMED' },
      });
      assert.equal(confirmRes.status, 200);

      const revertRes = await api(baseUrl, `/api/bookings/${bkId}/status`, {
        method: 'PATCH',
        token: bmAToken,
        body: { status: 'PENDING' },
      });
      assert.equal(revertRes.status, 400);

      const directCancel = await api(baseUrl, `/api/bookings/${bkId}/status`, {
        method: 'PATCH',
        token: bmAToken,
        body: { status: 'CANCELLED' },
      });
      assert.equal(directCancel.status, 400);
    }),

    testCase('H4: Customer & guest matching integrity (no phone hijacking or profile leakage)', async () => {
      // Walk-in guest created with phone 9555555555 and email walkin@h4.test (userId: null)
      const walkinGuestRes = await api(baseUrl, '/api/guests', {
        method: 'POST',
        token: bmAToken,
        headers: { 'x-branch-id': branchAId },
        body: {
          name: 'Walkin Original',
          phone: '9555555555',
          email: 'walkin@h4.test',
          notes: 'Walkin private note',
        },
      });
      assert.equal(walkinGuestRes.status, 201);
      const walkinGuestId = walkinGuestRes.json.data.guest._id;

      // New Customer registers with SAME phone 9555555555 but DIFFERENT email
      const regRes = await api(baseUrl, '/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Customer Alice',
          email: 'alice@h4.test',
          password: 'Password@123',
          phone: '9555555555',
        },
      });
      assert.equal(regRes.status, 201);
      customerUserId = regRes.json.data.user._id;

      customerToken = (
        await api(baseUrl, '/api/auth/login', {
          method: 'POST',
          body: { email: 'alice@h4.test', password: 'Password@123' },
        })
      ).json.data.accessToken;

      // Customer tries over-occupancy booking -> blocked (H2 identical validation for customer)
      const custOver = await api(baseUrl, '/api/customer/bookings', {
        method: 'POST',
        token: customerToken,
        body: {
          propertyId: branchAId,
          checkIn: '2027-05-01',
          checkOut: '2027-05-02',
          categoryId: catActiveAId,
          numberOfRooms: 1,
          adults: 3,
        },
      });
      assert.equal(custOver.status, 400);

      // Customer books legitimately
      const custBk1 = await api(baseUrl, '/api/customer/bookings', {
        method: 'POST',
        token: customerToken,
        body: {
          propertyId: branchAId,
          checkIn: '2027-05-01',
          checkOut: '2027-05-02',
          categoryId: catActiveAId,
          numberOfRooms: 1,
          adults: 2,
        },
      });
      assert.equal(custBk1.status, 201);
      const aliceGuestId = custBk1.json.data.guest._id;

      // Must NOT link Alice's userId to the walk-in guest with the same phone
      assert.notEqual(aliceGuestId, walkinGuestId);
      const walkinCheck = await Guest.findById(walkinGuestId).lean();
      assert.equal(walkinCheck.userId, null);
      assert.equal(walkinCheck.email, 'walkin@h4.test');

      // Returning customer books a 2nd stay -> reuses Alice's own Guest profile and preserves history
      const custBk2 = await api(baseUrl, '/api/customer/bookings', {
        method: 'POST',
        token: customerToken,
        body: {
          propertyId: branchAId,
          checkIn: '2027-05-10',
          checkOut: '2027-05-12',
          categoryId: catActiveAId,
          numberOfRooms: 1,
          adults: 1,
        },
      });
      assert.equal(custBk2.status, 201);
      assert.equal(custBk2.json.data.guest._id, aliceGuestId);

      const custHistory = await api(baseUrl, '/api/customer/bookings', { token: customerToken });
      assert.equal(custHistory.status, 200);
      assert.equal(custHistory.json.data.bookings.length, 2);
    }),

    testCase('H5: Reports guest branch-scoping, payment/refund exclusion & role access', async () => {
      // Create a booking + successful payment (3000) + guest in Branch B
      const bkB = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: owner1Token,
        headers: { 'x-branch-id': branchBId },
        body: {
          checkIn: '2027-06-01',
          checkOut: '2027-06-02',
          roomIds: [room201BId],
          adults: 2,
          guest: { name: 'Beta Only Guest', phone: '9666666666', email: 'betaonly@h5.test' },
        },
      });
      assert.equal(bkB.status, 201);
      const bkBId = bkB.json.data.booking._id;

      const payB = await api(baseUrl, '/api/payments', {
        method: 'POST',
        token: owner1Token,
        body: { bookingId: bkBId, amount: 3000, method: 'UPI' },
      });
      assert.equal(payB.status, 201);

      // In Branch A, create a booking with a failed payment (1500), a successful payment (4000), and a refund (1000)
      const bkA = await api(baseUrl, '/api/bookings', {
        method: 'POST',
        token: bmAToken,
        headers: { 'x-branch-id': branchAId },
        body: {
          checkIn: '2027-06-05',
          checkOut: '2027-06-07',
          roomIds: [room101Id],
          adults: 1,
          guest: { name: 'Alpha Report Guest', phone: '9777777777', email: 'alpharep@h5.test' },
        },
      });
      assert.equal(bkA.status, 201);
      const bkAId = bkA.json.data.booking._id;

      const failA = await api(baseUrl, '/api/payments', {
        method: 'POST',
        token: bmAToken,
        body: { bookingId: bkAId, amount: 1500, method: 'CREDIT_CARD', simulateFailure: true },
      });
      assert.equal(failA.status, 402);

      const okA = await api(baseUrl, '/api/payments', {
        method: 'POST',
        token: bmAToken,
        body: { bookingId: bkAId, amount: 4000, method: 'CREDIT_CARD' },
      });
      assert.equal(okA.status, 201);

      const refA = await api(baseUrl, `/api/payments/${okA.json.data.payment._id}/refund`, {
        method: 'POST',
        token: bmAToken,
        body: { amount: 1000, reason: 'Partial refund test' },
      });
      assert.equal(refA.status, 200);

      // 1. Branch Manager A Dashboard & Payments Report (Branch A only!)
      // Branch A gross = 4600 (H1) + 4000 = 8600; refunds = 1000; net = 7600 (excludes Branch B's 3000 and failed 1500!)
      const [bmDash, bmPayRep] = await Promise.all([
        api(baseUrl, '/api/reports/dashboard', { token: bmAToken }),
        api(baseUrl, '/api/reports/payments', { token: bmAToken }),
      ]);
      assert.equal(bmDash.status, 200);
      assert.equal(bmDash.json.data.revenue.grossCollected, 8600);
      assert.equal(bmDash.json.data.revenue.totalRefunded, 1000);
      assert.equal(bmDash.json.data.revenue.netRevenue, 7600);

      // Verify Branch A guest count excludes Beta Only Guest (belongs exclusively to Branch B)
      const totalTenantGuests = await Guest.countDocuments({ tenantId: tenant1Id });
      assert.ok(bmDash.json.data.totalGuests < totalTenantGuests);

      assert.equal(bmPayRep.status, 200);
      assert.equal(bmPayRep.json.data.summary.successfulGross, 8600);
      assert.equal(bmPayRep.json.data.summary.totalRefunds, 1000);
      assert.equal(bmPayRep.json.data.summary.netCollected, 7600);
      assert.equal(bmPayRep.json.data.summary.failedAmount, 1500);
      assert.equal(bmPayRep.json.data.summary.failedCount, 1);

      // byMethod must NOT include the failed 1500 or double-count the 1000 refund row
      const ccMethod = bmPayRep.json.data.byMethod.find((m) => m._id === 'CREDIT_CARD');
      assert.equal(ccMethod.totalAmount, 6600); // 2600 (H1) + 4000 (H5)
      assert.equal(ccMethod.refundedAmount, 1000);
      assert.equal(ccMethod.netAmount, 5600);

      // 2. Branch Manager A blocked from Branch B reports
      const bmCross = await api(baseUrl, `/api/reports/dashboard?propertyId=${branchBId}`, {
        token: bmAToken,
      });
      assert.equal(bmCross.status, 403);

      // 3. Tenant Owner sees combined Branch A + Branch B (gross = 8600 + 3000 = 11600, net = 10600)
      const ownerDash = await api(baseUrl, '/api/reports/dashboard', { token: owner1Token });
      assert.equal(ownerDash.status, 200);
      assert.equal(ownerDash.json.data.revenue.grossCollected, 11600);
      assert.equal(ownerDash.json.data.revenue.totalRefunded, 1000);
      assert.equal(ownerDash.json.data.revenue.netRevenue, 10600);
      assert.equal(ownerDash.json.data.totalGuests, totalTenantGuests);

      // 4. Super Admin can query both tenant-scoped and platform-wide reports
      const [saTenantDash, saGlobalDash] = await Promise.all([
        api(baseUrl, '/api/reports/dashboard', {
          token: superAdminToken,
          headers: { 'x-tenant-id': tenant1Id },
        }),
        api(baseUrl, '/api/reports/dashboard', { token: superAdminToken }),
      ]);
      assert.equal(saTenantDash.status, 200);
      assert.equal(saTenantDash.json.data.revenue.netRevenue, 10600);
      assert.equal(saGlobalDash.status, 200);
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
  console.log(`\nPhase H Integrity Summary: ${results.length - failed.length}/${results.length} test groups passed.`);
  if (failed.length > 0) {
    process.exit(1);
  }
}

runPhaseHTests().catch(async (err) => {
  console.error(`[PHASE H TEST ERROR] ${err.message}`);
  await disconnectDatabase();
  process.exit(1);
});
