import { ProxyRoute } from '../models/ProxyRoute.js';
import { TelemetryLog } from '../models/TelemetryLog.js';

export const DEFAULT_ROUTES = [
  {
    name: 'Payments Settlement Gateway',
    slug: 'payments-api',
    targetUrl: 'http://localhost:5000/api/sandbox/payments',
    description:
      'Simulates intermittent 503 gateway drops and network jitter during peak checkout bursts.',
    isActive: true,
    chaosEnabled: true,
    faultConfig: {
      latencyMs: 180,
      jitterMs: 220,
      failureRate: 30,
      failureStatusCode: 503,
      corruptJsonRate: 0,
      rateLimitPerMinute: 0,
    },
  },
  {
    name: 'Cloud GPU Inventory Service',
    slug: 'gpu-inventory',
    targetUrl: 'http://localhost:5000/api/sandbox/inventory',
    description:
      'Tests frontend & SDK schema resilience by corrupting 35% of JSON responses with malformed types.',
    isActive: true,
    chaosEnabled: true,
    faultConfig: {
      latencyMs: 80,
      jitterMs: 90,
      failureRate: 10,
      failureStatusCode: 502,
      corruptJsonRate: 35,
      rateLimitPerMinute: 0,
    },
  },
  {
    name: 'Zero-Trust Auth Verifier',
    slug: 'auth-verifier',
    targetUrl: 'http://localhost:5000/api/sandbox/auth-session',
    description:
      'Enforces an aggressive 12 req/min sliding-window quota to test HTTP 429 backoff behavior.',
    isActive: true,
    chaosEnabled: true,
    faultConfig: {
      latencyMs: 45,
      jitterMs: 40,
      failureRate: 0,
      failureStatusCode: 429,
      corruptJsonRate: 0,
      rateLimitPerMinute: 12,
    },
  },
  {
    name: 'External Public Todo API',
    slug: 'public-todos',
    targetUrl: 'https://jsonplaceholder.typicode.com/todos/1',
    description:
      'Live external HTTPS upstream target demonstrating real reverse-proxy fault injection over internet endpoints.',
    isActive: true,
    chaosEnabled: false,
    faultConfig: {
      latencyMs: 300,
      jitterMs: 150,
      failureRate: 25,
      failureStatusCode: 504,
      corruptJsonRate: 15,
      rateLimitPerMinute: 0,
    },
  },
];

export async function seedInitialData({ forceReset = false } = {}) {
  const existingCount = await ProxyRoute.countDocuments();
  if (existingCount > 0 && !forceReset) {
    return { seeded: false, routeCount: existingCount };
  }

  if (forceReset) {
    await TelemetryLog.deleteMany({});
    await ProxyRoute.deleteMany({});
  }

  const createdRoutes = await ProxyRoute.insertMany(DEFAULT_ROUTES);
  const paymentsRoute = createdRoutes.find((r) => r.slug === 'payments-api');
  const gpuRoute = createdRoutes.find((r) => r.slug === 'gpu-inventory');
  const authRoute = createdRoutes.find((r) => r.slug === 'auth-verifier');

  const now = Date.now();
  const sampleLogs = [
    {
      routeId: paymentsRoute._id,
      routeSlug: 'payments-api',
      method: 'GET',
      pathSuffix: '/',
      targetUrlResolved: paymentsRoute.targetUrl,
      outcome: 'PASSED',
      statusCode: 200,
      injectedLatencyMs: 215,
      upstreamLatencyMs: 8,
      totalDurationMs: 223,
      faultDetails: 'Passed through with +215ms injected latency',
      responsePreview: '{"service":"payments-ledger-v2","status":"SETTLED","amount":149.99}',
      experimentTag: 'seed-baseline',
      createdAt: new Date(now - 55_000),
    },
    {
      routeId: paymentsRoute._id,
      routeSlug: 'payments-api',
      method: 'GET',
      pathSuffix: '/',
      targetUrlResolved: paymentsRoute.targetUrl,
      outcome: 'FAULT_ERROR',
      statusCode: 503,
      injectedLatencyMs: 310,
      upstreamLatencyMs: 0,
      totalDurationMs: 312,
      faultDetails: 'Injected HTTP 503 (roll 14.2% < 30%) after +310ms delay',
      responsePreview: '{"faultInjected":true,"faultType":"HTTP_ERROR_INJECTION","statusCode":503}',
      experimentTag: 'seed-baseline',
      createdAt: new Date(now - 48_000),
    },
    {
      routeId: gpuRoute._id,
      routeSlug: 'gpu-inventory',
      method: 'GET',
      pathSuffix: '/',
      targetUrlResolved: gpuRoute.targetUrl,
      outcome: 'FAULT_CORRUPTED',
      statusCode: 200,
      injectedLatencyMs: 112,
      upstreamLatencyMs: 6,
      totalDurationMs: 118,
      faultDetails: 'Corrupted JSON fields [service, sku] (roll 19.4% < 35%)',
      responsePreview:
        '{"service":"__CORRUPTED_STRING_PAYLOAD__","sku":"__CORRUPTED_STRING_PAYLOAD__","__faultlabCorrupted":true}',
      experimentTag: 'seed-baseline',
      createdAt: new Date(now - 36_000),
    },
    {
      routeId: gpuRoute._id,
      routeSlug: 'gpu-inventory',
      method: 'GET',
      pathSuffix: '/',
      targetUrlResolved: gpuRoute.targetUrl,
      outcome: 'PASSED',
      statusCode: 200,
      injectedLatencyMs: 95,
      upstreamLatencyMs: 5,
      totalDurationMs: 100,
      faultDetails: 'Passed through with +95ms injected latency',
      responsePreview: '{"service":"cloud-gpu-inventory","sku":"NVIDIA-H100-80GB","availableNodes":18}',
      experimentTag: 'seed-baseline',
      createdAt: new Date(now - 24_000),
    },
    {
      routeId: authRoute._id,
      routeSlug: 'auth-verifier',
      method: 'GET',
      pathSuffix: '/',
      targetUrlResolved: authRoute.targetUrl,
      outcome: 'PASSED',
      statusCode: 200,
      injectedLatencyMs: 52,
      upstreamLatencyMs: 4,
      totalDurationMs: 56,
      faultDetails: 'Passed through with +52ms injected latency',
      responsePreview: '{"service":"zero-trust-identity","sessionActive":true,"role":"sre-operator"}',
      experimentTag: 'seed-baseline',
      createdAt: new Date(now - 12_000),
    },
  ];

  await TelemetryLog.insertMany(sampleLogs);

  return {
    seeded: true,
    routeCount: createdRoutes.length,
    telemetryCount: sampleLogs.length,
  };
}
