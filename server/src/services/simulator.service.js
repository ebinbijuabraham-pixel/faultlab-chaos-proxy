import { ProxyRoute } from '../models/ProxyRoute.js';
import { ApiError } from '../utils/ApiError.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function executeResilientOperation({
  operationIndex,
  proxyUrl,
  maxRetries,
  clientTimeoutMs,
  rejectCorruptedJson,
  experimentTag,
}) {
  const opStarted = Date.now();
  let attemptsUsed = 0;
  let lastStatus = 0;
  let lastOutcome = 'UNKNOWN';
  let firstAttemptSucceeded = false;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    attemptsUsed += 1;
    try {
      const res = await fetch(proxyUrl, {
        method: 'GET',
        headers: {
          accept: 'application/json',
          'x-faultlab-experiment': experimentTag,
        },
        signal: AbortSignal.timeout(clientTimeoutMs),
      });

      lastStatus = res.status;
      lastOutcome = res.headers.get('x-faultlab-outcome') || (res.ok ? 'PASSED' : 'HTTP_ERROR');
      const isCorruptedHeader = res.headers.get('x-faultlab-corrupted') === 'true';

      let bodyJson = null;
      try {
        bodyJson = await res.json();
      } catch {
        bodyJson = null;
      }

      const schemaRejected =
        rejectCorruptedJson && (isCorruptedHeader || Boolean(bodyJson?.__faultlabCorrupted));

      if (res.ok && !schemaRejected) {
        if (attempt === 0) firstAttemptSucceeded = true;
        return {
          operationIndex,
          survived: true,
          recoveredByRetry: attempt > 0,
          firstAttemptSucceeded,
          attemptsUsed,
          finalStatus: lastStatus,
          finalOutcome: lastOutcome,
          durationMs: Date.now() - opStarted,
        };
      }

      if (schemaRejected) {
        lastOutcome = 'CLIENT_SCHEMA_REJECTED';
      }
    } catch (err) {
      const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
      lastStatus = isTimeout ? 408 : 503;
      lastOutcome = isTimeout ? 'CLIENT_TIMEOUT_CUTOFF' : 'NETWORK_FAILURE';
    }

    if (attempt < maxRetries) {
      await sleep(50 * (attempt + 1)); // Exponential/linear micro-backoff
    }
  }

  return {
    operationIndex,
    survived: false,
    recoveredByRetry: false,
    firstAttemptSucceeded: false,
    attemptsUsed,
    finalStatus: lastStatus,
    finalOutcome: lastOutcome,
    durationMs: Date.now() - opStarted,
  };
}

export async function runBurstSimulation({
  baseOrigin,
  slug,
  requestCount = 12,
  concurrency = 4,
  maxRetries = 0,
  clientTimeoutMs = 4000,
  rejectCorruptedJson = true,
  experimentTag = 'burst-sim',
}) {
  const route = await ProxyRoute.findOne({ slug: slug.toLowerCase() });
  if (!route) {
    throw new ApiError(404, `Proxy route "${slug}" does not exist.`, 'PROXY_ROUTE_NOT_FOUND');
  }

  const proxyUrl = `${baseOrigin}/proxy/${route.slug}`;
  const operations = [];
  const indices = Array.from({ length: requestCount }, (_, i) => i + 1);

  for (let i = 0; i < indices.length; i += concurrency) {
    const batch = indices.slice(i, i + concurrency);
    const batchResults = await Promise.all(
      batch.map((idx) =>
        executeResilientOperation({
          operationIndex: idx,
          proxyUrl,
          maxRetries,
          clientTimeoutMs,
          rejectCorruptedJson,
          experimentTag,
        })
      )
    );
    operations.push(...batchResults);
  }

  const totalOperations = operations.length;
  const firstAttemptSuccessCount = operations.filter((o) => o.firstAttemptSucceeded).length;
  const finalSurvivedCount = operations.filter((o) => o.survived).length;
  const recoveredByRetryCount = operations.filter((o) => o.recoveredByRetry).length;
  const totalHttpAttempts = operations.reduce((acc, o) => acc + o.attemptsUsed, 0);
  const avgOperationLatencyMs =
    totalOperations > 0
      ? Math.round(operations.reduce((acc, o) => acc + o.durationMs, 0) / totalOperations)
      : 0;

  return {
    route: {
      name: route.name,
      slug: route.slug,
      chaosEnabled: route.chaosEnabled,
    },
    policy: {
      requestCount,
      concurrency,
      maxRetries,
      clientTimeoutMs,
      rejectCorruptedJson,
      experimentTag,
    },
    metrics: {
      totalOperations,
      totalHttpAttempts,
      firstAttemptSuccessCount,
      rawFirstAttemptRate: Number(((firstAttemptSuccessCount / totalOperations) * 100).toFixed(1)),
      finalSurvivedCount,
      effectiveSurvivalRate: Number(((finalSurvivedCount / totalOperations) * 100).toFixed(1)),
      recoveredByRetryCount,
      avgOperationLatencyMs,
    },
    operations,
  };
}
