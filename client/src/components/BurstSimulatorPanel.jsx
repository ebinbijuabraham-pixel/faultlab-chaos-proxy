import { useEffect, useState } from 'react';
import { ArrowUpRight, RefreshCw, Shield, Sparkles, Zap } from 'lucide-react';

export default function BurstSimulatorPanel({
  routes,
  selectedSlug,
  onChangeSlug,
  onRunSimulation,
  isSimulating,
  simReport,
}) {
  const [requestCount, setRequestCount] = useState(15);
  const [concurrency, setConcurrency] = useState(5);
  const [maxRetries, setMaxRetries] = useState(2);
  const [clientTimeoutMs, setClientTimeoutMs] = useState(2500);
  const [rejectCorruptedJson, setRejectCorruptedJson] = useState(true);

  useEffect(() => {
    if (!selectedSlug && routes.length > 0) {
      onChangeSlug(routes[0].slug);
    }
  }, [routes, selectedSlug, onChangeSlug]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedSlug) return;
    onRunSimulation({
      slug: selectedSlug,
      requestCount,
      concurrency,
      maxRetries,
      clientTimeoutMs,
      rejectCorruptedJson,
      experimentTag: `burst-${maxRetries}retry`,
    });
  };

  const metrics = simReport?.metrics;

  return (
    <aside className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Burst &amp; Retry Resilience Lab</h2>
            <p className="text-[11px] text-slate-400">
              Prove how client retries &amp; schema validation survive chaos
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
        <div>
          <label className="block text-xs font-medium text-slate-300">Target Proxy Route</label>
          <select
            value={selectedSlug}
            onChange={(e) => onChangeSlug(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
          >
            {routes.map((r) => (
              <option key={r._id} value={r.slug}>
                {r.name} (/proxy/{r.slug}) {r.chaosEnabled ? '🔥' : '✅'}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">Burst Size</span>
              <span className="font-mono font-semibold text-white">{requestCount} ops</span>
            </div>
            <input
              type="range"
              min="4"
              max="30"
              value={requestCount}
              onChange={(e) => setRequestCount(Number(e.target.value))}
              className="mt-1.5 h-1.5 w-full cursor-pointer accent-amber-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">Client Retries</span>
              <span className="font-mono font-semibold text-emerald-400">{maxRetries}x</span>
            </div>
            <input
              type="range"
              min="0"
              max="3"
              value={maxRetries}
              onChange={(e) => setMaxRetries(Number(e.target.value))}
              className="mt-1.5 h-1.5 w-full cursor-pointer accent-emerald-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">Concurrency</span>
              <span className="font-mono text-slate-200">{concurrency} workers</span>
            </div>
            <input
              type="range"
              min="1"
              max="10"
              value={concurrency}
              onChange={(e) => setConcurrency(Number(e.target.value))}
              className="mt-1.5 h-1.5 w-full cursor-pointer accent-sky-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">Timeout Cutoff</span>
              <span className="font-mono text-slate-200">{clientTimeoutMs}ms</span>
            </div>
            <input
              type="range"
              min="500"
              max="6000"
              step="250"
              value={clientTimeoutMs}
              onChange={(e) => setClientTimeoutMs(Number(e.target.value))}
              className="mt-1.5 h-1.5 w-full cursor-pointer accent-indigo-400"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={rejectCorruptedJson}
            onChange={(e) => setRejectCorruptedJson(e.target.checked)}
            className="h-3.5 w-3.5 rounded accent-amber-500"
          />
          <span>Strict client schema guard (detect &amp; retry corrupted JSON)</span>
        </label>

        <button
          type="submit"
          disabled={isSimulating || routes.length === 0}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/15 transition hover:from-amber-400 hover:to-orange-400 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${isSimulating ? 'animate-spin' : ''}`} />
          <span>{isSimulating ? 'Executing Burst Traffic...' : 'Launch Burst Experiment'}</span>
        </button>
      </form>

      {/* Simulation Outcome Comparison */}
      {metrics && (
        <div className="mt-5 space-y-3 border-t border-slate-800 pt-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">
              Experiment Result: <span className="font-mono text-amber-300">/{simReport.route.slug}</span>
            </span>
            {metrics.recoveredByRetryCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                <Sparkles className="h-3 w-3" />+{metrics.recoveredByRetryCount} rescued by retry
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3">
              <p className="text-[11px] text-slate-400">Naive Client (0 Retries)</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-200">
                {metrics.rawFirstAttemptRate}%
              </p>
              <p className="text-[11px] text-slate-500">
                {metrics.firstAttemptSuccessCount}/{metrics.totalOperations} passed 1st try
              </p>
            </div>

            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3">
              <p className="flex items-center gap-1 text-[11px] text-emerald-300">
                <Shield className="h-3 w-3" /> Resilient Client
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-emerald-400">
                {metrics.effectiveSurvivalRate}%
              </p>
              <p className="text-[11px] text-slate-400">
                {metrics.finalSurvivedCount}/{metrics.totalOperations} survived ({metrics.totalHttpAttempts} HTTP calls)
              </p>
            </div>
          </div>

          {/* Operation Pill Grid */}
          <div>
            <p className="mb-1.5 text-[11px] text-slate-400">
              Per-Operation Trace (Avg {metrics.avgOperationLatencyMs}ms):
            </p>
            <div className="grid grid-cols-5 gap-1.5">
              {simReport.operations.map((op) => {
                let badgeStyle = 'border-rose-500/40 bg-rose-500/15 text-rose-300';
                if (op.survived && op.recoveredByRetry) {
                  badgeStyle = 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200';
                } else if (op.survived) {
                  badgeStyle = 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
                }

                return (
                  <div
                    key={op.operationIndex}
                    title={`Op #${op.operationIndex}: ${
                      op.survived ? 'SURVIVED' : 'FAILED'
                    } | Attempts: ${op.attemptsUsed} | Final: ${op.finalOutcome} (${op.durationMs}ms)`}
                    className={`flex flex-col items-center rounded-lg border px-1.5 py-1 font-mono text-[10px] ${badgeStyle}`}
                  >
                    <span className="font-bold">#{op.operationIndex}</span>
                    <span className="opacity-80">
                      {op.attemptsUsed > 1 ? `${op.attemptsUsed}x try` : `${op.durationMs}ms`}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[10px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> 1st-try pass
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-cyan-400" /> Rescued by retry
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-rose-500" /> Exhausted / Failed
              </span>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
