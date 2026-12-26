import { Router } from 'express';
import { getDatabaseMeta } from '../config/db.js';
import {
  createRoute,
  deleteRoute,
  getRouteById,
  listRoutes,
  updateRoute,
} from '../controllers/route.controller.js';
import { handleBurstSimulation } from '../controllers/simulator.controller.js';
import {
  clearTelemetryLogs,
  fetchTelemetryStats,
  listTelemetryLogs,
} from '../controllers/telemetry.controller.js';
import { validateRequest } from '../middlewares/validate.middleware.js';
import { seedInitialData } from '../seed/seedData.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  burstSimulatorSchema,
  createRouteSchema,
  objectIdParamSchema,
  updateRouteSchema,
} from '../validators/route.validator.js';
import sandboxRoutes from './sandbox.routes.js';

const router = Router();

// Health Check
router.get('/health', (_req, res) => {
  res.json({
    success: true,
    service: 'faultlab-chaos-proxy',
    timestamp: new Date().toISOString(),
    database: getDatabaseMeta(),
  });
});

// Proxy Route Management
router.get('/routes', listRoutes);
router.post('/routes', validateRequest(createRouteSchema), createRoute);
router.get('/routes/:id', validateRequest(objectIdParamSchema), getRouteById);
router.patch('/routes/:id', validateRequest(updateRouteSchema), updateRoute);
router.delete('/routes/:id', validateRequest(objectIdParamSchema), deleteRoute);

// Telemetry & Aggregations
router.get('/telemetry', listTelemetryLogs);
router.get('/telemetry/stats', fetchTelemetryStats);
router.delete('/telemetry', clearTelemetryLogs);

// Burst & Retry Resilience Simulator
router.post('/simulator/burst', validateRequest(burstSimulatorSchema), handleBurstSimulation);

// Demo Data Reset / Seed
router.post(
  '/seed',
  asyncHandler(async (_req, res) => {
    const summary = await seedInitialData({ forceReset: true });
    res.json({
      success: true,
      message: 'Demo chaos routes and baseline telemetry restored.',
      data: summary,
    });
  })
);

// Built-In Microservice Sandbox
router.use('/sandbox', sandboxRoutes);

export default router;
