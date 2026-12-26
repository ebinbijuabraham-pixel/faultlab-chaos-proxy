import { useState } from 'react';
import { ChevronDown, ChevronRight, Filter, RefreshCw, Terminal, Trash2 } from 'lucide-react';

const OUTCOME_BADGE = {
  PASSED: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  FAULT_ERROR: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  FAULT_CORRUPTED: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  FAULT_RATE_LIMIT: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
  UPSTREAM_ERROR: 'border-orange-500/40 bg-orange-500/15 text-orange-300',
};

export default function TelemetryConsole({
  logs,
  routes,
  filterSlug,
  filterOutcome,
  onChangeFilterSlug,
  onChangeFilterOutcome,
  onRefresh,
  onClearLogs,
  isLoading,
}) {
  const [expandedId, setExpandedId] = useState(null);

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Terminal className="h-5 w-5 text-sky-400" />
          <div>
            <h2 className="text-base font-bold text-white">Live Proxy Telemetry &amp; Payload Inspector</h2>
            <p className="text-xs text-slate-400">
              Click any request row to inspect injected latency breakdown and raw/corrupted JSON response preview
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={filterSlug}
              onChange={(e) => onChangeFilterSlug(e.target.value)}
              className="bg-transparent text-slate-200 focus:outline-none"
            >
              <option value="" className="bg-slate-900">All Routes</option>
              {routes.map((r) => (
                <option key={r._id} value={r.slug} className="bg-slate-900">
                  /{r.slug}
                </option>
              ))}
            </select>
          </div>

          <select
            value={filterOutcome}
            onChange={(e) => onChangeFilterOutcome(e.target.value)}
            className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
          >
            <option value="">All Outcomes</option>
            <option value="PASSED">PASSED</option>
            <option value="FAULT_ERROR">FAULT_ERROR</option>
            <option value="FAULT_CORRUPTED">FAULT_CORRUPTED</option>
            <option value="FAULT_RATE_LIMIT">FAULT_RATE_LIMIT</option>
            <option value="UPSTREAM_ERROR">UPSTREAM_ERROR</option>
          </select>

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={onClearLogs}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Logs</span>
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-800/90 bg-slate-950/80">
        {logs.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No telemetry events match the active filter. Send a probe or launch a traffic burst above.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-slate-900/90 font-mono text-[11px] uppercase text-slate-400">
              <tr>
                <th className="w-8 px-3 py-2.5" />
                <th className="px-3 py-2.5">Time</th>
                <th className="px-3 py-2.5">Route</th>
                <th className="px-3 py-2.5">Outcome</th>
                <th className="px-3 py-2.5">HTTP</th>
                <th className="px-3 py-2.5">Timing</th>
                <th className="px-3 py-2.5">Chaos Audit Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {logs.map((log) => {
                const isExpanded = expandedId === log._id;
                const outcomeStyle = OUTCOME_BADGE[log.outcome] || 'border-slate-700 text-slate-300';
                const timeStr = new Date(log.createdAt).toLocaleTimeString();

                return (
                  <FragmentRow
                    key={log._id}
                    log={log}
                    isExpanded={isExpanded}
                    onToggle={() => setExpandedId(isExpanded ? null : log._id)}
                    outcomeStyle={outcomeStyle}
                    timeStr={timeStr}
                  />
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

function FragmentRow({ log, isExpanded, onToggle, outcomeStyle, timeStr }) {
  return (
    <>
      <tr
        onClick={onToggle}
        className="cursor-pointer transition hover:bg-slate-900/70"
      >
        <td className="px-3 py-2.5 text-slate-500">
          {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        </td>
        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-slate-400">
          {timeStr}
        </td>
        <td className="whitespace-nowrap px-3 py-2.5 font-mono font-medium text-amber-300">
          /{log.routeSlug}
        </td>
        <td className="whitespace-nowrap px-3 py-2.5">
          <span className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${outcomeStyle}`}>
            {log.outcome}
          </span>
        </td>
        <td className="whitespace-nowrap px-3 py-2.5 font-mono font-bold text-slate-200">
          {log.statusCode}
        </td>
        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-slate-300">
          {log.totalDurationMs}ms
          {log.injectedLatencyMs > 0 && (
            <span className="ml-1 text-indigo-400">(+{log.injectedLatencyMs}ms)</span>
          )}
        </td>
        <td className="max-w-md truncate px-3 py-2.5 text-slate-300">{log.faultDetails}</td>
      </tr>
      {isExpanded && (
        <tr className="bg-slate-950">
          <td colSpan={7} className="px-5 py-3.5">
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
              <div>
                <p className="text-[11px] text-slate-500">Resolved Upstream Target</p>
                <p className="mt-0.5 break-all font-mono text-slate-300">{log.targetUrlResolved}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Latency Split</p>
                <p className="mt-0.5 font-mono text-slate-300">
                  Injected: <span className="text-indigo-300">{log.injectedLatencyMs}ms</span> · Upstream:{' '}
                  <span className="text-emerald-300">{log.upstreamLatencyMs}ms</span> · Tag:{' '}
                  <span className="text-amber-300">{log.experimentTag}</span>
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Method &amp; Path</p>
                <p className="mt-0.5 font-mono text-slate-300">
                  {log.method} {log.pathSuffix}
                </p>
              </div>
            </div>
            <div className="mt-2.5">
              <p className="text-[11px] text-slate-500">Captured Payload Preview</p>
              <pre className="mt-1 overflow-x-auto rounded-lg border border-slate-800 bg-slate-900/90 p-2.5 font-mono text-[11px] text-amber-100">
                {log.responsePreview || '(empty body)'}
              </pre>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
