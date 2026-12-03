import { fileURLToPath } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { ACCOUNT_TYPES, USER_STATUS } from '../utils/constants.js';

export async function seedSuperAdmin() {
  const email = env.SUPER_ADMIN_EMAIL;
  const password = env.SUPER_ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error(
      'SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be set in environment variables to seed Super Admin.'
    );
  }

  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.accountType !== ACCOUNT_TYPES.SUPER_ADMIN) {
      throw new Error(`A non-SUPER_ADMIN user already exists with email ${email}.`);
    }
    console.log(`[SEED] Super Admin already exists (${email}). Skipping creation.`);
    return existing;
  }

  const superAdmin = await User.create({
    name: env.SUPER_ADMIN_NAME,
    email,
    password,
    phone: env.SUPER_ADMIN_PHONE,
    accountType: ACCOUNT_TYPES.SUPER_ADMIN,
    status: USER_STATUS.ACTIVE,
    isEmailVerified: true,
  });

  console.log(`[SEED] Super Admin created successfully (${superAdmin.email}).`);
  return superAdmin;
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirectRun) {
  connectDatabase()
    .then(() => seedSuperAdmin())
    .then(() => disconnectDatabase())
    .catch(async (err) => {
      console.error(`[SEED ERROR] Failed to seed Super Admin: ${err.message}`);
      await disconnectDatabase();
      process.exit(1);
    });
}
