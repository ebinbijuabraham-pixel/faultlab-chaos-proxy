import 'dotenv/config';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { seedInitialData } from './seed/seedData.js';

const PORT = Number(process.env.PORT) || 5000;

async function bootstrap() {
  await connectDatabase();

  if (process.env.AUTO_SEED_ON_EMPTY !== 'false') {
    const seedResult = await seedInitialData({ forceReset: false });
    if (seedResult.seeded) {
      console.log(`[Seed] Auto-seeded ${seedResult.routeCount} default chaos proxy routes.`);
    }
  }

  const app = createApp();
  const server = app.listen(PORT, () => {
    console.log(`[FaultLab] Chaos Reverse-Proxy & API listening on http://localhost:${PORT}`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[FaultLab] Received ${signal}. Closing server gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[FaultLab] Fatal startup error:', err);
  process.exit(1);
});
