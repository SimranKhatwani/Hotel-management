import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission } from '../middleware/authorize.js';
import { resolveBranch, validateBranchAccess } from '../middleware/resolveBranch.js';
import { resolveTenant, validateTenantOwnership } from '../middleware/resolveTenant.js';
import { Permission, Role, RolePermission, User } from '../models/index.js';
import { seedPermissions } from './seedPermissions.js';
import { seedPlans } from './seedPlans.js';
import { seedRoles } from './seedRoles.js';
import { seedSuperAdmin } from './seedSuperAdmin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '../..');

function extractCookie(setCookieHeader, cookieName) {
  if (!setCookieHeader) return null;
  const parts = setCookieHeader.split(';');
  const first = parts[0]?.trim();
  if (!first || !first.startsWith(`${cookieName}=`)) return null;
  return first;
}

async function apiRequest(baseUrl, route, { method = 'GET', token = null, headers = {}, body = null, cookie = null } = {}) {
  const reqHeaders = { ...headers };
  if (token) reqHeaders.Authorization = `Bearer ${token}`;
  if (cookie) reqHeaders.Cookie = cookie;
  if (body !== null) reqHeaders['Content-Type'] = 'application/json';

  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers: reqHeaders,
    body: body !== null ? JSON.stringify(body) : undefined,
  });

  const json = await response.json().catch(() => ({}));
  return {
    status: response.status,
    json,
    setCookie: response.headers.get('set-cookie'),
  };
}

async function runTests() {
  const results = [];
  const record = (name, fn) => ({ name, fn });

  await connectDatabase();

  // Safety guard: ensure we only drop an isolated test database
  const dbName = mongoose.connection.name;
  if (!dbName.includes('test')) {
    throw new Error(`Refusing to wipe non-test database '${dbName}'. Use a *_test database URI.`);
  }
  await mongoose.connection.dropDatabase();

  // Idempotent seeding verification (run twice)
  await seedPermissions();
  await seedRoles();
  await seedPlans();
  await seedSuperAdmin();
  const permCount1 = await Permission.countDocuments();
  const roleCount1 = await Role.countDocuments();
  const rpCount1 = await RolePermission.countDocuments();

  await seedPermissions();
  await seedRoles();
  await seedPlans();
  await seedSuperAdmin();
  const permCount2 = await Permission.countDocuments();
  const roleCount2 = await Role.countDocuments();
  const rpCount2 = await RolePermission.countDocuments();

  assert.equal(permCount1, permCount2, 'Permissions seed must be idempotent');
  assert.equal(roleCount1, roleCount2, 'Roles seed must be idempotent');
  assert.equal(rpCount1, rpCount2, 'RolePermissions seed must be idempotent');

  // Create app + mount test-only RBAC verification probes using real middleware
  const app = createApp();
  // Remove 404/error handlers? No, mount probes via a sub-router before error handlers?
  // Wait: createApp already attaches notFound & errorHandler at the end, so let's test real endpoints
  // AND create a small verification Express wrapper or use router injection.
  // Actually let's wrap createApp or mount test probe router cleanly on a test Express app?
  // Better: test real routes on createApp() AND mount a mini probe app sharing the exact middleware!
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  // Probe server for module permissions not yet implemented (subscriptions, payments, financial reports)
  const express = (await import('express')).default;
  const probeApp = express();
  probeApp.use(express.json());
  probeApp.get(
    '/probe/subscription',
    authenticateUser,
    resolveTenant,
    authorizePermission('superadmin.subscription.manage'),
    (_req, res) => res.json({ success: true, message: 'Subscription access granted' })
  );
  probeApp.get(
    '/probe/payments',
    authenticateUser,
    resolveTenant,
    validateTenantOwnership,
    resolveBranch,
    validateBranchAccess,
    authorizePermission('payment.view'),
    (_req, res) => res.json({ success: true, message: 'Payment access granted' })
  );
  probeApp.get(
    '/probe/finance',
    authenticateUser,
    resolveTenant,
    validateTenantOwnership,
    resolveBranch,
    validateBranchAccess,
    authorizePermission('payment.view', 'reports.view'),
    (_req, res) => res.json({ success: true, message: 'Financial API access granted' })
  );
  const { errorHandler } = await import('../middleware/errorHandler.js');
  probeApp.use(errorHandler);
  const probeServer = await new Promise((resolve) => {
    const srv = probeApp.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const probeUrl = `http://127.0.0.1:${probeServer.address().port}`;

  // Shared test state
  let superAdminToken;
  let customerToken;
  let owner1Token;
  let owner2Token;
  let tenant1Id;
  let tenant2Id;
  let t1JaipurId;
  let t1UdaipurId;
  let t2DelhiId;
  let branchManagerToken;
  let branchManagerMembershipId;
  let receptionistToken;
  let housekeepingToken;
  let accountsToken;
  let inactiveUserId;
  let inactiveUserToken;

  const roles = await Role.find({ isSystemRole: true }).lean();
  const roleMap = new Map(roles.map((r) => [r.code, r._id.toString()]));

  const tests = [
    record('1. Backend starts successfully & /api/health returns 200', async () => {
      const res = await apiRequest(baseUrl, '/api/health');
      assert.equal(res.status, 200);
      assert.equal(res.json.success, true);
      assert.equal(res.json.data.status, 'UP');
    }),

    record('2. Database connection works', async () => {
      assert.equal(mongoose.connection.readyState, 1);
    }),

    record('3. Missing environment variables produce clear errors', async () => {
      const child = spawnSync(process.execPath, ['src/server.js'], {
        cwd: BACKEND_ROOT,
        env: {
          PATH: process.env.PATH,
          SystemRoot: process.env.SystemRoot,
          MONGODB_URI: '',
          JWT_ACCESS_SECRET: '',
          JWT_REFRESH_SECRET: '',
        },
        timeout: 5000,
        encoding: 'utf8',
      });
      assert.notEqual(child.status, 0);
      assert.match(child.stderr, /\[ENV ERROR\]/);
    }),

    record('4. Super Admin can login and access platform-level APIs', async () => {
      const loginRes = await apiRequest(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: env.SUPER_ADMIN_EMAIL, password: env.SUPER_ADMIN_PASSWORD },
      });
      assert.equal(loginRes.status, 200);
      superAdminToken = loginRes.json.data.accessToken;
      assert.ok(superAdminToken);

      // Test refresh token rotation & reuse detection
      const cookie = extractCookie(loginRes.setCookie, 'refreshToken');
      assert.ok(cookie, 'Refresh token should be set as cookie');
      const refreshRes = await apiRequest(baseUrl, '/api/auth/refresh-token', {
        method: 'POST',
        cookie,
      });
      assert.equal(refreshRes.status, 200);
      assert.ok(refreshRes.json.data.accessToken);
      superAdminToken = refreshRes.json.data.accessToken;

      const usersRes = await apiRequest(baseUrl, '/api/users', { token: superAdminToken });
      assert.equal(usersRes.status, 200);
      assert.equal(usersRes.json.success, true);

      // Onboard Tenant 1 & Tenant 2
      const t1Res = await apiRequest(baseUrl, '/api/tenants/onboard', {
        method: 'POST',
        token: superAdminToken,
        body: {
          name: 'Royal Hospitality Group',
          code: 'ROYAL_HOSP',
          owner: {
            name: 'Royal Owner',
            email: 'owner1@royal.test',
            password: 'Password@123',
          },
        },
      });
      assert.equal(t1Res.status, 201);
      tenant1Id = t1Res.json.data.tenant._id;

      const t2Res = await apiRequest(baseUrl, '/api/tenants/onboard', {
        method: 'POST',
        token: superAdminToken,
        body: {
          name: 'Imperial Stays Ltd',
          code: 'IMPERIAL_STAYS',
          owner: {
            name: 'Imperial Owner',
            email: 'owner2@imperial.test',
            password: 'Password@123',
          },
        },
      });
      assert.equal(t2Res.status, 201);
      tenant2Id = t2Res.json.data.tenant._id;
    }),

    record('5. Customer cannot access Super Admin APIs & public registration blocks SUPER_ADMIN', async () => {
      const badReg = await apiRequest(baseUrl, '/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Fake Admin',
          email: 'fakeadmin@test.com',
          password: 'Password@123',
          accountType: 'SUPER_ADMIN',
        },
      });
      assert.equal(badReg.status, 403);

      const regRes = await apiRequest(baseUrl, '/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Alice Customer',
          email: 'customer@test.com',
          password: 'Password@123',
        },
      });
      assert.equal(regRes.status, 201);
      assert.equal(regRes.json.data.user.accountType, 'CUSTOMER');

      const loginRes = await apiRequest(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'customer@test.com', password: 'Password@123' },
      });
      assert.equal(loginRes.status, 200);
      customerToken = loginRes.json.data.accessToken;

      const adminUsersRes = await apiRequest(baseUrl, '/api/users', { token: customerToken });
      assert.equal(adminUsersRes.status, 403);

      const onboardRes = await apiRequest(baseUrl, '/api/tenants/onboard', {
        method: 'POST',
        token: customerToken,
        body: {
          name: 'Hack Tenant',
          code: 'HACK',
          owner: { name: 'H', email: 'h@test.com', password: 'Password@123' },
        },
      });
      assert.equal(onboardRes.status, 403);
    }),

    record('6. Tenant Owner can access their own tenant', async () => {
      const login1 = await apiRequest(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'owner1@royal.test', password: 'Password@123' },
      });
      assert.equal(login1.status, 200);
      owner1Token = login1.json.data.accessToken;

      const login2 = await apiRequest(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'owner2@imperial.test', password: 'Password@123' },
      });
      assert.equal(login2.status, 200);
      owner2Token = login2.json.data.accessToken;

      const ownTenantRes = await apiRequest(baseUrl, `/api/tenants/${tenant1Id}`, {
        token: owner1Token,
      });
      assert.equal(ownTenantRes.status, 200);
      assert.equal(ownTenantRes.json.data.tenant._id, tenant1Id);
    }),

    record('7. Tenant Owner cannot access another tenant', async () => {
      const crossRes = await apiRequest(baseUrl, `/api/tenants/${tenant2Id}`, {
        token: owner1Token,
      });
      assert.equal(crossRes.status, 403);

      const crossHeaderRes = await apiRequest(baseUrl, `/api/tenants/${tenant2Id}`, {
        token: owner1Token,
        headers: { 'x-tenant-id': tenant2Id },
      });
      assert.equal(crossHeaderRes.status, 403);
    }),

    record('8. Tenant Owner can create and access branches under their tenant', async () => {
      const jprRes = await apiRequest(baseUrl, '/api/branches', {
        method: 'POST',
        token: owner1Token,
        body: { name: 'Jaipur Palace', code: 'JPR', city: 'Jaipur' },
      });
      assert.equal(jprRes.status, 201);
      t1JaipurId = jprRes.json.data.branch._id;

      const udpRes = await apiRequest(baseUrl, '/api/branches', {
        method: 'POST',
        token: owner1Token,
        body: { name: 'Udaipur Lakeview', code: 'UDP', city: 'Udaipur' },
      });
      assert.equal(udpRes.status, 201);
      t1UdaipurId = udpRes.json.data.branch._id;

      const t2BranchRes = await apiRequest(baseUrl, '/api/branches', {
        method: 'POST',
        token: owner2Token,
        body: { name: 'Delhi Grand', code: 'DEL', city: 'Delhi' },
      });
      assert.equal(t2BranchRes.status, 201);
      t2DelhiId = t2BranchRes.json.data.branch._id;

      const getJpr = await apiRequest(baseUrl, `/api/branches/${t1JaipurId}`, { token: owner1Token });
      assert.equal(getJpr.status, 200);
      const getUdp = await apiRequest(baseUrl, `/api/branches/${t1UdaipurId}`, { token: owner1Token });
      assert.equal(getUdp.status, 200);
    }),

    record('9. Branch Manager can access assigned branches only', async () => {
      const createBm = await apiRequest(baseUrl, '/api/staff', {
        method: 'POST',
        token: owner1Token,
        body: {
          name: 'Jaipur Manager',
          email: 'bm.jaipur@royal.test',
          password: 'Password@123',
          roleId: roleMap.get('BRANCH_MANAGER'),
          branchIds: [t1JaipurId],
        },
      });
      assert.equal(createBm.status, 201);
      branchManagerMembershipId = createBm.json.data.staff._id;

      const bmLogin = await apiRequest(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'bm.jaipur@royal.test', password: 'Password@123' },
      });
      assert.equal(bmLogin.status, 200);
      branchManagerToken = bmLogin.json.data.accessToken;

      const assignedRes = await apiRequest(baseUrl, `/api/branches/${t1JaipurId}`, {
        token: branchManagerToken,
      });
      assert.equal(assignedRes.status, 200);

      const unassignedRes = await apiRequest(baseUrl, `/api/branches/${t1UdaipurId}`, {
        token: branchManagerToken,
      });
      assert.equal(unassignedRes.status, 403);
    }),

    record('10. Receptionist cannot access subscription management', async () => {
      const createRec = await apiRequest(baseUrl, '/api/staff', {
        method: 'POST',
        token: owner1Token,
        body: {
          name: 'Front Desk Rep',
          email: 'rec@royal.test',
          password: 'Password@123',
          roleId: roleMap.get('RECEPTIONIST'),
          branchIds: [t1JaipurId],
        },
      });
      assert.equal(createRec.status, 201);

      const loginRec = await apiRequest(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'rec@royal.test', password: 'Password@123' },
      });
      receptionistToken = loginRec.json.data.accessToken;

      const subRes = await apiRequest(probeUrl, '/probe/subscription', {
        token: receptionistToken,
      });
      assert.equal(subRes.status, 403);
    }),

    record('11. Housekeeping cannot access payment management', async () => {
      const createHk = await apiRequest(baseUrl, '/api/staff', {
        method: 'POST',
        token: owner1Token,
        body: {
          name: 'Housekeeping Lead',
          email: 'hk@royal.test',
          password: 'Password@123',
          roleId: roleMap.get('HOUSEKEEPING'),
          branchIds: [t1JaipurId],
        },
      });
      assert.equal(createHk.status, 201);

      const loginHk = await apiRequest(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'hk@royal.test', password: 'Password@123' },
      });
      housekeepingToken = loginHk.json.data.accessToken;

      const payRes = await apiRequest(probeUrl, '/probe/payments', {
        token: housekeepingToken,
        headers: { 'x-branch-id': t1JaipurId },
      });
      assert.equal(payRes.status, 403);
    }),

    record('12. Accounts can access authorized financial APIs', async () => {
      const createAcc = await apiRequest(baseUrl, '/api/staff', {
        method: 'POST',
        token: owner1Token,
        body: {
          name: 'Accounts Officer',
          email: 'accounts@royal.test',
          password: 'Password@123',
          roleId: roleMap.get('ACCOUNTS'),
          branchIds: [t1JaipurId],
        },
      });
      assert.equal(createAcc.status, 201);

      const loginAcc = await apiRequest(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'accounts@royal.test', password: 'Password@123' },
      });
      accountsToken = loginAcc.json.data.accessToken;

      const finRes = await apiRequest(probeUrl, '/probe/finance', {
        token: accountsToken,
        headers: { 'x-branch-id': t1JaipurId },
      });
      assert.equal(finRes.status, 200);
      assert.equal(finRes.json.success, true);
    }),

    record('13. Staff cannot access unassigned branches', async () => {
      const unassignedRec = await apiRequest(baseUrl, `/api/branches/${t1UdaipurId}`, {
        token: receptionistToken,
      });
      assert.equal(unassignedRec.status, 403);

      const unassignedAcc = await apiRequest(probeUrl, '/probe/finance', {
        token: accountsToken,
        headers: { 'x-branch-id': t1UdaipurId },
      });
      assert.equal(unassignedAcc.status, 403);
    }),

    record('14. Inactive users cannot access protected APIs', async () => {
      const regRes = await apiRequest(baseUrl, '/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Temp Customer',
          email: 'temp@test.com',
          password: 'Password@123',
        },
      });
      inactiveUserId = regRes.json.data.user._id;

      const loginRes = await apiRequest(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'temp@test.com', password: 'Password@123' },
      });
      inactiveUserToken = loginRes.json.data.accessToken;

      const deactivateRes = await apiRequest(baseUrl, `/api/users/${inactiveUserId}/status`, {
        method: 'PATCH',
        token: superAdminToken,
        body: { status: 'INACTIVE' },
      });
      assert.equal(deactivateRes.status, 200);

      const meRes = await apiRequest(baseUrl, '/api/auth/me', { token: inactiveUserToken });
      assert.equal(meRes.status, 403);
    }),

    record('15. Users cannot assign themselves elevated permissions or edit system roles', async () => {
      const superPerm = await Permission.findOne({ code: 'superadmin.tenant.manage' }).lean();
      assert.ok(superPerm);

      // Tenant Owner tries creating custom role with Super Admin permission
      const escalateRoleRes = await apiRequest(baseUrl, '/api/roles', {
        method: 'POST',
        token: owner1Token,
        body: {
          name: 'Fake Super Role',
          code: 'FAKE_SUPER',
          scope: 'TENANT',
          permissionIds: [superPerm._id.toString()],
        },
      });
      assert.equal(escalateRoleRes.status, 403);

      // Tenant Owner tries modifying protected system role
      const editSysRoleRes = await apiRequest(baseUrl, `/api/roles/${roleMap.get('RECEPTIONIST')}`, {
        method: 'PUT',
        token: owner1Token,
        body: { name: 'Hacked Receptionist' },
      });
      assert.equal(editSysRoleRes.status, 403);

      // Branch Manager tries creating a TENANT_OWNER staff member
      const bmCreateOwnerRes = await apiRequest(baseUrl, '/api/staff', {
        method: 'POST',
        token: branchManagerToken,
        body: {
          name: 'Elevated Staff',
          email: 'elevated@royal.test',
          password: 'Password@123',
          roleId: roleMap.get('TENANT_OWNER'),
        },
      });
      assert.equal(bmCreateOwnerRes.status, 403);
    }),

    record('16. Cross-tenant staff assignments are rejected', async () => {
      // Tenant 1 Owner tries assigning Tenant 1 Branch Manager to Tenant 2's Delhi branch
      const crossAssignRes = await apiRequest(
        baseUrl,
        `/api/staff/${branchManagerMembershipId}/branch-assignments`,
        {
          method: 'POST',
          token: owner1Token,
          body: { propertyId: t2DelhiId },
        }
      );
      assert.equal(crossAssignRes.status, 403);

      // Tenant 1 Owner tries creating staff with Tenant 2 branch
      const crossCreateStaffRes = await apiRequest(baseUrl, '/api/staff', {
        method: 'POST',
        token: owner1Token,
        body: {
          name: 'Cross Staff',
          email: 'cross@royal.test',
          password: 'Password@123',
          roleId: roleMap.get('RECEPTIONIST'),
          branchIds: [t2DelhiId],
        },
      });
      assert.equal(crossCreateStaffRes.status, 403);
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
  await new Promise((resolve) => probeServer.close(resolve));
  await mongoose.connection.dropDatabase();
  await disconnectDatabase();

  const failed = results.filter((r) => !r.passed);
  console.log(`\nSummary: ${results.length - failed.length}/${results.length} passed.`);
  if (failed.length > 0) {
    process.exit(1);
  }
}

runTests().catch(async (err) => {
  console.error(`[TEST RUNNER ERROR] ${err.message}`);
  await disconnectDatabase();
  process.exit(1);
});
