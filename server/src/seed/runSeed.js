import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { seedInitialData } from './seedData.js';

async function main() {
  try {
    await connectDatabase();
    const result = await seedInitialData({ forceReset: true });
    console.log(`[Seed] Completed: ${result.routeCount} routes and ${result.telemetryCount} logs inserted.`);
  } catch (err) {
    console.error('[Seed] Failed:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}

main();
