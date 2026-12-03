import { fileURLToPath } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Permission } from '../models/index.js';
import { DEFAULT_PERMISSIONS } from './seedData.js';

export async function seedPermissions() {
  const operations = DEFAULT_PERMISSIONS.map((perm) => ({
    updateOne: {
      filter: { code: perm.code },
      update: {
        $set: {
          name: perm.name,
          module: perm.module,
          description: perm.description,
        },
        $setOnInsert: {
          code: perm.code,
        },
      },
      upsert: true,
    },
  }));

  await Permission.bulkWrite(operations);
  const count = await Permission.countDocuments();
  console.log(`[SEED] Permissions synchronized. Total permissions in DB: ${count}`);
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirectRun) {
  connectDatabase()
    .then(() => seedPermissions())
    .then(() => disconnectDatabase())
    .catch(async (err) => {
      console.error(`[SEED ERROR] Failed to seed permissions: ${err.message}`);
      await disconnectDatabase();
      process.exit(1);
    });
}
