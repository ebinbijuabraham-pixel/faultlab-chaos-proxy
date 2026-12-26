import { ProxyRoute } from '../models/ProxyRoute.js';
import { TelemetryLog } from '../models/TelemetryLog.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listRoutes = asyncHandler(async (_req, res) => {
  const routes = await ProxyRoute.find().sort({ createdAt: -1 });
  res.json({
    success: true,
    data: routes,
  });
});

export const getRouteById = asyncHandler(async (req, res) => {
  const route = await ProxyRoute.findById(req.params.id);
  if (!route) {
    throw new ApiError(404, 'Proxy route not found.', 'ROUTE_NOT_FOUND');
  }
  res.json({
    success: true,
    data: route,
  });
});

export const createRoute = asyncHandler(async (req, res) => {
  const existing = await ProxyRoute.findOne({ slug: req.body.slug });
  if (existing) {
    throw new ApiError(
      409,
      `A proxy route with slug "${req.body.slug}" already exists.`,
      'DUPLICATE_SLUG'
    );
  }

  const created = await ProxyRoute.create(req.body);
  res.status(201).json({
    success: true,
    data: created,
  });
});

export const updateRoute = asyncHandler(async (req, res) => {
  const route = await ProxyRoute.findById(req.params.id);
  if (!route) {
    throw new ApiError(404, 'Proxy route not found.', 'ROUTE_NOT_FOUND');
  }

  const { name, targetUrl, description, isActive, chaosEnabled, faultConfig } = req.body;

  if (name !== undefined) route.name = name;
  if (targetUrl !== undefined) route.targetUrl = targetUrl;
  if (description !== undefined) route.description = description;
  if (isActive !== undefined) route.isActive = isActive;
  if (chaosEnabled !== undefined) route.chaosEnabled = chaosEnabled;

  if (faultConfig !== undefined) {
    const currentConfig = route.faultConfig ? route.faultConfig.toObject() : {};
    route.faultConfig = {
      ...currentConfig,
      ...faultConfig,
    };
  }

  await route.save();

  res.json({
    success: true,
    data: route,
  });
});

export const deleteRoute = asyncHandler(async (req, res) => {
  const route = await ProxyRoute.findByIdAndDelete(req.params.id);
  if (!route) {
    throw new ApiError(404, 'Proxy route not found.', 'ROUTE_NOT_FOUND');
  }

  await TelemetryLog.deleteMany({ routeId: route._id });

  res.json({
    success: true,
    message: `Deleted route "${route.slug}" and its telemetry logs.`,
  });
});
