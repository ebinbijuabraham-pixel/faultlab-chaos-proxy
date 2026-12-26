import { ProxyRoute } from '../models/ProxyRoute.js';
import { TelemetryLog } from '../models/TelemetryLog.js';
import { ApiError } from '../utils/ApiError.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function truncatePreview(text, maxLen = 360) {
  if (!text) return '';
  return text.length > maxLen ? `${text.slice(0, maxLen)}...` : text;
}

/**
 * Mutates a cloned JSON response payload to simulate schema drift / malformed upstream payloads.
 */
export function corruptJsonPayload(input) {
  if (input === null || typeof input !== 'object') {
    return {
      __faultlabCorrupted: true,
      corruptedValue: 'INVALID_PRIMITIVE_PAYLOAD',
    };
  }

  if (Array.isArray(input)) {
    const copy = structuredClone(input);
    if (copy.length > 0 && typeof copy[0] === 'object' && copy[0] !== null) {
      copy[0] = corruptJsonPayload(copy[0]).mutated;
    } else {
      copy.unshift({ __faultlabCorrupted: true, malformedItem: null });
    }
    return {
      mutated: copy,
      corruptedFields: ['[0]'],
    };
  }

  const clone = structuredClone(input);
  const keys = Object.keys(clone).filter((k) => !k.startsWith('_'));
  const corruptedFields = [];

  for (const key of keys.slice(0, 2)) {
    const val = clone[key];
    corruptedFields.push(key);
    if (typeof val === 'number') {
      clone[key] = null; // Breaks numeric parsers expecting a number
    } else if (typeof val === 'boolean') {
      clone[key] = 'NOT_A_BOOLEAN'; // Type mismatch
    } else if (typeof val === 'string') {
      clone[key] = '__CORRUPTED_STRING_PAYLOAD__';
    } else {
      clone[key] = null;
    }
  }

  clone.__faultlabCorrupted = true;
  return {
    mutated: clone,
    corruptedFields: corruptedFields.length > 0 ? corruptedFields : ['__faultlabCorrupted'],
  };
}

/**
 * Resolves the target upstream URL, dynamically rebasing localhost /api/sandbox/* targets
 * to the active server host:port so tests and custom PORT configs work seamlessly.
 */
function buildResolvedTargetUrl(routeTargetUrl, pathSuffix, queryString, activeHostHeader) {
  const base = new URL(routeTargetUrl);
  const isLoopback = ['localhost', '127.0.0.1'].includes(base.hostname.toLowerCase());

  if (isLoopback && base.pathname.startsWith('/api/sandbox/') && activeHostHeader) {
    base.host = activeHostHeader;
  }

  if (pathSuffix && pathSuffix !== '/') {
    const cleanBase = base.pathname.replace(/\/+$/, '');
    const cleanSuffix = pathSuffix.startsWith('/') ? pathSuffix : `/${pathSuffix}`;
    base.pathname = `${cleanBase}${cleanSuffix}`;
  }

  if (queryString) {
    const extraParams = new URLSearchParams(queryString);
    for (const [k, v] of extraParams.entries()) {
      base.searchParams.set(k, v);
    }
  }

  return base.toString();
}

export async function executeChaosProxyRequest({
  slug,
  pathSuffix = '/',
  queryString = '',
  method = 'GET',
  headers = {},
  body = undefined,
  activeHostHeader = '',
  experimentTag = 'live',
}) {
  const startedAt = Date.now();
  const route = await ProxyRoute.findOne({ slug: slug.toLowerCase() });

  if (!route) {
    throw new ApiError(404, `No proxy route configured for slug "${slug}".`, 'PROXY_ROUTE_NOT_FOUND');
  }

  if (!route.isActive) {
    throw new ApiError(503, `Proxy route "${route.name}" is currently paused.`, 'PROXY_ROUTE_DISABLED');
  }

  const targetUrlResolved = buildResolvedTargetUrl(
    route.targetUrl,
    pathSuffix,
    queryString,
    activeHostHeader
  );

  const cfg = route.faultConfig || {};
  const chaosOn = Boolean(route.chaosEnabled);

  // 1. Sliding-Window Rate Limit Check (last 60 seconds)
  if (chaosOn && cfg.rateLimitPerMinute > 0) {
    const windowStart = new Date(Date.now() - 60_000);
    const recentRequests = await TelemetryLog.countDocuments({
      routeId: route._id,
      createdAt: { $gte: windowStart },
    });

    if (recentRequests >= cfg.rateLimitPerMinute) {
      const totalDurationMs = Date.now() - startedAt;
      const payload = {
        faultInjected: true,
        faultType: 'RATE_LIMIT_EXCEEDED',
        route: route.slug,
        limitPerMinute: cfg.rateLimitPerMinute,
        message: `FaultLab Chaos Rate Limiter: exceeded ${cfg.rateLimitPerMinute} req/min window.`,
      };
      const preview = truncatePreview(JSON.stringify(payload));

      await TelemetryLog.create({
        routeId: route._id,
        routeSlug: route.slug,
        method,
        pathSuffix,
        targetUrlResolved,
        outcome: 'FAULT_RATE_LIMIT',
        statusCode: 429,
        injectedLatencyMs: 0,
        upstreamLatencyMs: 0,
        totalDurationMs,
        faultDetails: `Rate limit triggered (${recentRequests}/${cfg.rateLimitPerMinute} req in 60s)`,
        responsePreview: preview,
        experimentTag,
      });

      return {
        statusCode: 429,
        isJson: true,
        body: payload,
        headers: {
          'X-FaultLab-Route': route.slug,
          'X-FaultLab-Outcome': 'FAULT_RATE_LIMIT',
          'X-FaultLab-Injected-Latency': '0',
          'X-FaultLab-Total-Ms': String(totalDurationMs),
        },
      };
    }
  }

  // 2. Latency + Jitter Injection
  let injectedLatencyMs = 0;
  if (chaosOn && (cfg.latencyMs > 0 || cfg.jitterMs > 0)) {
    const jitter = cfg.jitterMs > 0 ? Math.floor(Math.random() * (cfg.jitterMs + 1)) : 0;
    injectedLatencyMs = cfg.latencyMs + jitter;
    if (injectedLatencyMs > 0) {
      await sleep(injectedLatencyMs);
    }
  }

  // 3. Probabilistic HTTP Failure Injection
  if (chaosOn && cfg.failureRate > 0) {
    const roll = Math.random() * 100;
    if (roll < cfg.failureRate) {
      const statusCode = cfg.failureStatusCode || 503;
      const totalDurationMs = Date.now() - startedAt;
      const payload = {
        faultInjected: true,
        faultType: 'HTTP_ERROR_INJECTION',
        route: route.slug,
        statusCode,
        injectedLatencyMs,
        message: `FaultLab injected HTTP ${statusCode} fault (roll ${roll.toFixed(1)} < ${cfg.failureRate}%).`,
      };

      await TelemetryLog.create({
        routeId: route._id,
        routeSlug: route.slug,
        method,
        pathSuffix,
        targetUrlResolved,
        outcome: 'FAULT_ERROR',
        statusCode,
        injectedLatencyMs,
        upstreamLatencyMs: 0,
        totalDurationMs,
        faultDetails: `Injected HTTP ${statusCode} (roll ${roll.toFixed(1)}% < ${cfg.failureRate}%)${
          injectedLatencyMs ? ` after +${injectedLatencyMs}ms delay` : ''
        }`,
        responsePreview: truncatePreview(JSON.stringify(payload)),
        experimentTag,
      });

      return {
        statusCode,
        isJson: true,
        body: payload,
        headers: {
          'X-FaultLab-Route': route.slug,
          'X-FaultLab-Outcome': 'FAULT_ERROR',
          'X-FaultLab-Injected-Latency': String(injectedLatencyMs),
          'X-FaultLab-Total-Ms': String(totalDurationMs),
        },
      };
    }
  }

  // 4. Forward Request Upstream
  const upstreamStartedAt = Date.now();
  const forwardHeaders = {
    accept: headers.accept || 'application/json, text/plain, */*',
    'user-agent': 'FaultLab-ChaosProxy/1.0',
  };
  if (headers['content-type']) {
    forwardHeaders['content-type'] = headers['content-type'];
  }
  if (headers.authorization) {
    forwardHeaders.authorization = headers.authorization;
  }

  const fetchOptions = {
    method,
    headers: forwardHeaders,
    signal: AbortSignal.timeout(10_000),
  };

  if (!['GET', 'HEAD'].includes(method.toUpperCase()) && body !== undefined) {
    if (typeof body === 'object' && Object.keys(body).length > 0) {
      fetchOptions.body = JSON.stringify(body);
      fetchOptions.headers['content-type'] = 'application/json';
    } else if (typeof body === 'string' && body.length > 0) {
      fetchOptions.body = body;
    }
  }

  let upstreamRes;
  let rawText = '';
  try {
    upstreamRes = await fetch(targetUrlResolved, fetchOptions);
    rawText = await upstreamRes.text();
  } catch (err) {
    const upstreamLatencyMs = Date.now() - upstreamStartedAt;
    const totalDurationMs = Date.now() - startedAt;
    const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    const statusCode = isTimeout ? 504 : 502;
    const payload = {
      faultInjected: false,
      faultType: isTimeout ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNREACHABLE',
      route: route.slug,
      message: `Upstream target failed: ${err.message}`,
    };

    await TelemetryLog.create({
      routeId: route._id,
      routeSlug: route.slug,
      method,
      pathSuffix,
      targetUrlResolved,
      outcome: 'UPSTREAM_ERROR',
      statusCode,
      injectedLatencyMs,
      upstreamLatencyMs,
      totalDurationMs,
      faultDetails: `Upstream fetch error: ${err.message}`,
      responsePreview: truncatePreview(JSON.stringify(payload)),
      experimentTag,
    });

    return {
      statusCode,
      isJson: true,
      body: payload,
      headers: {
        'X-FaultLab-Route': route.slug,
        'X-FaultLab-Outcome': 'UPSTREAM_ERROR',
        'X-FaultLab-Injected-Latency': String(injectedLatencyMs),
        'X-FaultLab-Total-Ms': String(totalDurationMs),
      },
    };
  }

  const upstreamLatencyMs = Date.now() - upstreamStartedAt;
  const contentType = upstreamRes.headers.get('content-type') || '';
  let parsedJson = null;
  let isJson = false;

  if (contentType.includes('application/json') || rawText.trim().startsWith('{') || rawText.trim().startsWith('[')) {
    try {
      parsedJson = JSON.parse(rawText);
      isJson = true;
    } catch {
      isJson = false;
    }
  }

  // 5. Probabilistic JSON Payload Corruption (only on valid upstream 2xx JSON)
  if (chaosOn && isJson && upstreamRes.ok && cfg.corruptJsonRate > 0) {
    const corruptRoll = Math.random() * 100;
    if (corruptRoll < cfg.corruptJsonRate) {
      const { mutated, corruptedFields } = corruptJsonPayload(parsedJson);
      const totalDurationMs = Date.now() - startedAt;
      const serialized = JSON.stringify(mutated);

      await TelemetryLog.create({
        routeId: route._id,
        routeSlug: route.slug,
        method,
        pathSuffix,
        targetUrlResolved,
        outcome: 'FAULT_CORRUPTED',
        statusCode: upstreamRes.status,
        injectedLatencyMs,
        upstreamLatencyMs,
        totalDurationMs,
        faultDetails: `Corrupted JSON fields [${corruptedFields.join(', ')}] (roll ${corruptRoll.toFixed(1)}% < ${cfg.corruptJsonRate}%)`,
        responsePreview: truncatePreview(serialized),
        experimentTag,
      });

      return {
        statusCode: upstreamRes.status,
        isJson: true,
        body: mutated,
        headers: {
          'X-FaultLab-Route': route.slug,
          'X-FaultLab-Outcome': 'FAULT_CORRUPTED',
          'X-FaultLab-Corrupted': 'true',
          'X-FaultLab-Injected-Latency': String(injectedLatencyMs),
          'X-FaultLab-Total-Ms': String(totalDurationMs),
        },
      };
    }
  }

  // 6. Healthy Pass-Through (or non-injected upstream 4xx/5xx)
  const totalDurationMs = Date.now() - startedAt;
  const outcome = upstreamRes.status >= 500 ? 'UPSTREAM_ERROR' : 'PASSED';
  const faultDetails =
    outcome === 'UPSTREAM_ERROR'
      ? `Upstream returned HTTP ${upstreamRes.status}`
      : injectedLatencyMs > 0
      ? `Passed through with +${injectedLatencyMs}ms injected latency`
      : 'Healthy upstream pass-through';

  await TelemetryLog.create({
    routeId: route._id,
    routeSlug: route.slug,
    method,
    pathSuffix,
    targetUrlResolved,
    outcome,
    statusCode: upstreamRes.status,
    injectedLatencyMs,
    upstreamLatencyMs,
    totalDurationMs,
    faultDetails,
    responsePreview: truncatePreview(rawText),
    experimentTag,
  });

  return {
    statusCode: upstreamRes.status,
    isJson,
    body: isJson ? parsedJson : rawText,
    contentType: contentType || 'text/plain; charset=utf-8',
    headers: {
      'X-FaultLab-Route': route.slug,
      'X-FaultLab-Outcome': outcome,
      'X-FaultLab-Injected-Latency': String(injectedLatencyMs),
      'X-FaultLab-Total-Ms': String(totalDurationMs),
    },
  };
}
