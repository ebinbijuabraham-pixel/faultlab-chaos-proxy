import { Activity, AlertTriangle, CheckCircle2, Clock, Zap } from 'lucide-react';

const OUTCOME_BAR_COLORS = {
  PASSED: 'bg-emerald-400 hover:bg-emerald-300',
  FAULT_ERROR: 'bg-rose-500 hover:bg-rose-400',
  FAULT_CORRUPTED: 'bg-amber-400 hover:bg-amber-300',
  FAULT_RATE_LIMIT: 'bg-purple-400 hover:bg-purple-300',
  UPSTREAM_ERROR: 'bg-orange-500 hover:bg-orange-400',
};

export default function KpiMetricsBar({ stats }) {
  const summary = stats?.summary || {
    totalRequests: 0,
    passedCount: 0,
    totalChaosInjected: 0,
    faultErrorCount: 0,
    corruptedCount: 0,
    rateLimitedCount: 0,
    survivalRate: 100,
    avgDurationMs: 0,
    maxDurationMs: 0,
    avgInjectedLatencyMs: 0,
  };

  const recentSeries = stats?.recentSeries || [];
  const maxBarLatency = Math.max(...recentSeries.map((r) => r.totalDurationMs || 1), 100);

  const survivalColor =
    summary.survivalRate >= 85
      ? 'text-emerald-400'
      : summary.survivalRate >= 60
      ? 'text-amber-400'
      : 'text-rose-400';

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-4">
        <div className="flex items-center justify-between text-xs font-medium text-slate-400">
          <span>Proxied Traffic</span>
          <Activity className="h-4 w-4 text-sky-400" />
        </div>
        <p className="mt-2 font-mono text-2xl font-bold text-white">{summary.totalRequests}</p>
        <p className="mt-1 text-xs text-slate-400">
          <span className="text-emerald-400 font-medium">{summary.passedCount}</span> clean pass-throughs
        </p>
      </div>

      <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-4">
        <div className="flex items-center justify-between text-xs font-medium text-slate-400">
          <span>Raw Survival Rate</span>
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
        </div>
        <p className={`mt-2 font-mono text-2xl font-bold ${survivalColor}`}>
          {summary.survivalRate}%
        </p>
        <p className="mt-1 text-xs text-slate-400">Unmutated HTTP 2xx responses</p>
      </div>

      <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-4">
        <div className="flex items-center justify-between text-xs font-medium text-slate-400">
          <span>Chaos Faults Injected</span>
          <Zap className="h-4 w-4 text-amber-400" />
        </div>
        <p className="mt-2 font-mono text-2xl font-bold text-amber-300">
          {summary.totalChaosInjected}
        </p>
        <p className="mt-1 text-[11px] text-slate-400">
          {summary.faultErrorCount} HTTP · {summary.corruptedCount} JSON · {summary.rateLimitedCount} 429s
        </p>
      </div>

      <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-4">
        <div className="flex items-center justify-between text-xs font-medium text-slate-400">
          <span>Avg / Peak Latency</span>
          <Clock className="h-4 w-4 text-indigo-400" />
        </div>
        <p className="mt-2 font-mono text-2xl font-bold text-white">
          {summary.avgDurationMs}
          <span className="text-sm font-normal text-slate-400">ms</span>
          <span className="mx-1.5 text-slate-600">/</span>
          <span className="text-base text-slate-300">{summary.maxDurationMs}ms</span>
        </p>
        <p className="mt-1 text-xs text-slate-400">
          +{summary.avgInjectedLatencyMs}ms avg chaos delay
        </p>
      </div>

      <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-4 sm:col-span-2 lg:col-span-1">
        <div className="flex items-center justify-between text-xs font-medium text-slate-400">
          <span>Live Pulse (Last {recentSeries.length || 0})</span>
          <AlertTriangle className="h-3.5 w-3.5 text-slate-400" />
        </div>
        <div className="mt-3 flex h-12 items-end gap-1 rounded-lg bg-slate-950/80 px-2 py-1.5">
          {recentSeries.length === 0 ? (
            <span className="m-auto text-[11px] text-slate-500">No requests recorded yet</span>
          ) : (
            recentSeries.map((pt) => {
              const heightPct = Math.max(
                18,
                Math.min(100, Math.round(((pt.totalDurationMs || 1) / maxBarLatency) * 100))
              );
              const colorClass = OUTCOME_BAR_COLORS[pt.outcome] || 'bg-slate-400';
              return (
                <div
                  key={pt._id}
                  style={{ height: `${heightPct}%` }}
                  title={`${pt.routeSlug} → ${pt.outcome} (HTTP ${pt.statusCode}, ${pt.totalDurationMs}ms)`}
                  className={`flex-1 min-w-[4px] rounded-t transition-all ${colorClass}`}
                />
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
