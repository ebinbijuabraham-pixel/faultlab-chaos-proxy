import { TelemetryLog } from '../models/TelemetryLog.js';

export async function getTelemetryStats({ routeSlug } = {}) {
  const matchStage = {};
  if (routeSlug) {
    matchStage.routeSlug = routeSlug.toLowerCase();
  }

  const [agg] = await TelemetryLog.aggregate([
    { $match: matchStage },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              totalRequests: { $sum: 1 },
              passedCount: {
                $sum: { $cond: [{ $eq: ['$outcome', 'PASSED'] }, 1, 0] },
              },
              faultErrorCount: {
                $sum: { $cond: [{ $eq: ['$outcome', 'FAULT_ERROR'] }, 1, 0] },
              },
              corruptedCount: {
                $sum: { $cond: [{ $eq: ['$outcome', 'FAULT_CORRUPTED'] }, 1, 0] },
              },
              rateLimitedCount: {
                $sum: { $cond: [{ $eq: ['$outcome', 'FAULT_RATE_LIMIT'] }, 1, 0] },
              },
              upstreamErrorCount: {
                $sum: { $cond: [{ $eq: ['$outcome', 'UPSTREAM_ERROR'] }, 1, 0] },
              },
              avgDurationMs: { $avg: '$totalDurationMs' },
              maxDurationMs: { $max: '$totalDurationMs' },
              avgInjectedLatencyMs: { $avg: '$injectedLatencyMs' },
            },
          },
        ],
        byRoute: [
          {
            $group: {
              _id: '$routeSlug',
              total: { $sum: 1 },
              passed: {
                $sum: { $cond: [{ $eq: ['$outcome', 'PASSED'] }, 1, 0] },
              },
              faultsInjected: {
                $sum: {
                  $cond: [
                    { $in: ['$outcome', ['FAULT_ERROR', 'FAULT_CORRUPTED', 'FAULT_RATE_LIMIT']] },
                    1,
                    0,
                  ],
                },
              },
              avgLatencyMs: { $avg: '$totalDurationMs' },
            },
          },
          { $sort: { total: -1 } },
        ],
        recentSeries: [
          { $sort: { createdAt: -1 } },
          { $limit: 30 },
          {
            $project: {
              _id: 1,
              routeSlug: 1,
              outcome: 1,
              statusCode: 1,
              totalDurationMs: 1,
              injectedLatencyMs: 1,
              createdAt: 1,
            },
          },
        ],
      },
    },
  ]);

  const rawTotals = agg?.totals?.[0] || {
    totalRequests: 0,
    passedCount: 0,
    faultErrorCount: 0,
    corruptedCount: 0,
    rateLimitedCount: 0,
    upstreamErrorCount: 0,
    avgDurationMs: 0,
    maxDurationMs: 0,
    avgInjectedLatencyMs: 0,
  };

  const totalRequests = rawTotals.totalRequests || 0;
  const totalChaosInjected =
    (rawTotals.faultErrorCount || 0) +
    (rawTotals.corruptedCount || 0) +
    (rawTotals.rateLimitedCount || 0);

  const survivalRate =
    totalRequests > 0
      ? Number(((rawTotals.passedCount / totalRequests) * 100).toFixed(1))
      : 100;

  const byRoute = (agg?.byRoute || []).map((item) => ({
    routeSlug: item._id,
    total: item.total,
    passed: item.passed,
    faultsInjected: item.faultsInjected,
    avgLatencyMs: Math.round(item.avgLatencyMs || 0),
    survivalRate: item.total > 0 ? Number(((item.passed / item.total) * 100).toFixed(1)) : 100,
  }));

  return {
    summary: {
      totalRequests,
      passedCount: rawTotals.passedCount || 0,
      totalChaosInjected,
      faultErrorCount: rawTotals.faultErrorCount || 0,
      corruptedCount: rawTotals.corruptedCount || 0,
      rateLimitedCount: rawTotals.rateLimitedCount || 0,
      upstreamErrorCount: rawTotals.upstreamErrorCount || 0,
      survivalRate,
      avgDurationMs: Math.round(rawTotals.avgDurationMs || 0),
      maxDurationMs: Math.round(rawTotals.maxDurationMs || 0),
      avgInjectedLatencyMs: Math.round(rawTotals.avgInjectedLatencyMs || 0),
    },
    byRoute,
    recentSeries: (agg?.recentSeries || []).reverse(),
  };
}
