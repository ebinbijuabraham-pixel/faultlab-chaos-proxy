import { TelemetryLog } from '../models/TelemetryLog.js';
import { getTelemetryStats } from '../services/telemetry.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listTelemetryLogs = asyncHandler(async (req, res) => {
  const { routeSlug, outcome, limit = 40 } = req.query;
  const filter = {};

  if (routeSlug) filter.routeSlug = String(routeSlug).toLowerCase();
  if (outcome) filter.outcome = String(outcome).toUpperCase();

  const parsedLimit = Math.min(Math.max(Number(limit) || 40, 1), 150);
  const logs = await TelemetryLog.find(filter).sort({ createdAt: -1 }).limit(parsedLimit);

  res.json({
    success: true,
    data: logs,
  });
});

export const fetchTelemetryStats = asyncHandler(async (req, res) => {
  const { routeSlug } = req.query;
  const stats = await getTelemetryStats({ routeSlug });
  res.json({
    success: true,
    data: stats,
  });
});

export const clearTelemetryLogs = asyncHandler(async (req, res) => {
  const { routeSlug } = req.query;
  const filter = routeSlug ? { routeSlug: String(routeSlug).toLowerCase() } : {};
  const deleted = await TelemetryLog.deleteMany(filter);

  res.json({
    success: true,
    message: `Cleared ${deleted.deletedCount} telemetry log entries.`,
    deletedCount: deleted.deletedCount,
  });
});
