import { fileURLToPath } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Permission, Role, RolePermission } from '../models/index.js';
import { ENTITY_STATUS } from '../utils/constants.js';
import { DEFAULT_ROLES } from './seedData.js';
import { seedPermissions } from './seedPermissions.js';

export async function seedRoles() {
  // Ensure permissions exist before linking role-permission records
  await seedPermissions();

  const allPermissions = await Permission.find({}).lean();
  const permissionByCode = new Map(allPermissions.map((p) => [p.code, p._id]));

  for (const roleDef of DEFAULT_ROLES) {
    const role = await Role.findOneAndUpdate(
      { code: roleDef.code, tenantId: null },
      {
        $set: {
          name: roleDef.name,
          description: roleDef.description,
          scope: roleDef.scope,
          isSystemRole: true,
          status: ENTITY_STATUS.ACTIVE,
        },
        $setOnInsert: {
          code: roleDef.code,
          tenantId: null,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    const permissionIds = roleDef.permissions
      .map((code) => permissionByCode.get(code))
      .filter(Boolean);

    if (permissionIds.length > 0) {
      const mappingOps = permissionIds.map((permissionId) => ({
        updateOne: {
          filter: { roleId: role._id, permissionId },
          update: {
            $setOnInsert: { roleId: role._id, permissionId },
          },
          upsert: true,
        },
      }));

      await RolePermission.bulkWrite(mappingOps);
    }

    // Keep system role permissions aligned with the canonical default definition
    await RolePermission.deleteMany({
      roleId: role._id,
      permissionId: { $nin: permissionIds },
    });
  }

  console.log(`[SEED] System roles and role-permission mappings synchronized (${DEFAULT_ROLES.length} roles).`);
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirectRun) {
  connectDatabase()
    .then(() => seedRoles())
    .then(() => disconnectDatabase())
    .catch(async (err) => {
      console.error(`[SEED ERROR] Failed to seed roles: ${err.message}`);
      await disconnectDatabase();
      process.exit(1);
    });
}
