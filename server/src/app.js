import cors from 'cors';
import express from 'express';
import { handleChaosProxy } from './controllers/proxy.controller.js';
import { errorMiddleware, notFoundMiddleware } from './middlewares/error.middleware.js';
import apiRoutes from './routes/api.routes.js';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : '*',
      exposedHeaders: [
        'X-FaultLab-Route',
        'X-FaultLab-Outcome',
        'X-FaultLab-Corrupted',
        'X-FaultLab-Injected-Latency',
        'X-FaultLab-Total-Ms',
      ],
    })
  );

  app.use(express.json({ limit: '512kb' }));
  app.use(express.urlencoded({ extended: true }));

  // Management REST API & Built-In Sandbox
  app.use('/api', apiRoutes);

  // Live Chaos Reverse-Proxy Engine
  app.all('/proxy/:slug', handleChaosProxy);
  app.all('/proxy/:slug/*', handleChaosProxy);

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}
