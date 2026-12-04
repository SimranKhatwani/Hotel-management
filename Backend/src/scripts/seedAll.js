import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { seedPermissions } from './seedPermissions.js';
import { seedPlans } from './seedPlans.js';
import { seedRoles } from './seedRoles.js';
import { seedSuperAdmin } from './seedSuperAdmin.js';

async function runAllSeeds() {
  try {
    await connectDatabase();
    await seedPermissions();
    await seedRoles();
    await seedPlans();
    await seedSuperAdmin();
    console.log('[SEED] All initial seed operations completed.');
  } finally {
    await disconnectDatabase();
  }
}

runAllSeeds().catch((err) => {
  console.error(`[SEED ERROR] ${err.message}`);
  process.exit(1);
});
