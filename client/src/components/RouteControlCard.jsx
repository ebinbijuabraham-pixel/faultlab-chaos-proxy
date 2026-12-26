import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Flame,
  Play,
  Save,
  ShieldCheck,
  Sliders,
  Trash2,
  Zap,
} from 'lucide-react';

const FAULT_CODES = [
  { code: 503, label: '503 Unavailable' },
  { code: 500, label: '500 Internal Error' },
  { code: 502, label: '502 Bad Gateway' },
  { code: 504, label: '504 Gateway Timeout' },
  { code: 429, label: '429 Too Many Req' },
  { code: 408, label: '408 Req Timeout' },
];

export default function RouteControlCard({
  route,
  routeStats,
  isSelectedForSim,
  onUpdateRoute,
  onDeleteRoute,
  onSendProbe,
  onSelectForSim,
}) {
  const [draft, setDraft] = useState(route.faultConfig);
  const [isSaving, setIsSaving] = useState(false);
  const [isProbing, setIsProbing] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setDraft(route.faultConfig);
  }, [route.faultConfig]);

  const isDirty =
    draft.latencyMs !== route.faultConfig.latencyMs ||
    draft.jitterMs !== route.faultConfig.jitterMs ||
    draft.failureRate !== route.faultConfig.failureRate ||
    draft.failureStatusCode !== route.faultConfig.failureStatusCode ||
    draft.corruptJsonRate !== route.faultConfig.corruptJsonRate ||
    draft.rateLimitPerMinute !== route.faultConfig.rateLimitPerMinute;

  const proxyPath = `/proxy/${route.slug}`;

  const handleCopyEndpoint = () => {
    const fullUrl = `${window.location.origin}${proxyPath}`;
    navigator.clipboard?.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleSaveConfig = async () => {
    setIsSaving(true);
    try {
      await onUpdateRoute(route._id, { faultConfig: draft });
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleChaos = async () => {
    setIsSaving(true);
    try {
      await onUpdateRoute(route._id, { chaosEnabled: !route.chaosEnabled });
    } finally {
      setIsSaving(false);
    }
  };

  const applyQuickPreset = (preset) => {
    setDraft((prev) => ({
      ...prev,
      ...preset,
    }));
  };

  const handleProbeClick = async () => {
    setIsProbing(true);
    try {
      await onSendProbe(route.slug);
    } finally {
      setIsProbing(false);
    }
  };

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border p-5 transition-all ${
        route.chaosEnabled
          ? 'border-amber-500/35 bg-slate-900/85 shadow-lg shadow-amber-950/10'
          : 'border-slate-800 bg-slate-900/60'
      }`}
    >
      <div>
        {/* Card Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-base font-bold text-white">{route.name}</h3>
              {routeStats && (
                <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                  {routeStats.survivalRate}% survival ({routeStats.total} req)
                </span>
              )}
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyEndpoint}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-950 px-2.5 py-1 font-mono text-xs text-amber-300 transition hover:border-amber-500/50"
                title="Copy full live proxy endpoint URL"
              >
                <span>{proxyPath}</span>
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>
              <span className="truncate font-mono text-[11px] text-slate-400" title={route.targetUrl}>
                → {route.targetUrl}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleChaos}
              disabled={isSaving}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                route.chaosEnabled
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
              }`}
            >
              {route.chaosEnabled ? (
                <>
                  <Flame className="h-3.5 w-3.5 text-amber-400" />
                  <span>CHAOS ARMED</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  <span>CLEAN BYPASS</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onDeleteRoute(route)}
              className="rounded-lg border border-slate-800 bg-slate-950/60 p-1.5 text-slate-400 transition hover:border-rose-500/40 hover:text-rose-400"
              title="Delete proxy route"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {route.description && (
          <p className="mt-2.5 text-xs leading-relaxed text-slate-400">{route.description}</p>
        )}

        {/* Quick Scenario Presets */}
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-3">
          <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
            <Sliders className="h-3 w-3" /> Presets:
          </span>
          <button
            type="button"
            onClick={() =>
              applyQuickPreset({
                latencyMs: 220,
                jitterMs: 180,
                failureRate: 40,
                failureStatusCode: 503,
                corruptJsonRate: 0,
              })
            }
            className="rounded-md border border-slate-700/80 bg-slate-800/60 px-2 py-0.5 text-[11px] text-slate-300 hover:border-rose-500/40 hover:text-rose-300"
          >
            40% 503 Outage
          </button>
          <button
            type="button"
            onClick={() =>
              applyQuickPreset({
                latencyMs: 900,
                jitterMs: 600,
                failureRate: 0,
                corruptJsonRate: 0,
              })
            }
            className="rounded-md border border-slate-700/80 bg-slate-800/60 px-2 py-0.5 text-[11px] text-slate-300 hover:border-indigo-500/40 hover:text-indigo-300"
          >
            Heavy Jitter (1.5s)
          </button>
          <button
            type="button"
            onClick={() =>
              applyQuickPreset({
                latencyMs: 90,
                jitterMs: 50,
                failureRate: 0,
                corruptJsonRate: 50,
              })
            }
            className="rounded-md border border-slate-700/80 bg-slate-800/60 px-2 py-0.5 text-[11px] text-slate-300 hover:border-amber-500/40 hover:text-amber-300"
          >
            50% Corrupt JSON
          </button>
          <button
            type="button"
            onClick={() =>
              applyQuickPreset({
                latencyMs: 0,
                jitterMs: 0,
                failureRate: 0,
                corruptJsonRate: 0,
                rateLimitPerMinute: 0,
              })
            }
            className="rounded-md border border-slate-700/80 bg-slate-800/60 px-2 py-0.5 text-[11px] text-slate-300 hover:border-emerald-500/40 hover:text-emerald-300"
          >
            Zero Faults
          </button>
        </div>

        {/* Chaos Sliders Grid */}
        <div className="mt-3.5 grid grid-cols-1 gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5 sm:grid-cols-2">
          <div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">Base Latency</span>
              <span className="font-mono font-semibold text-indigo-300">{draft.latencyMs} ms</span>
            </div>
            <input
              type="range"
              min="0"
              max="3000"
              step="25"
              value={draft.latencyMs}
              onChange={(e) => setDraft({ ...draft, latencyMs: Number(e.target.value) })}
              className="mt-1.5 h-1.5 w-full cursor-pointer accent-indigo-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">Random Jitter</span>
              <span className="font-mono font-semibold text-indigo-300">+{draft.jitterMs} ms</span>
            </div>
            <input
              type="range"
              min="0"
              max="2000"
              step="25"
              value={draft.jitterMs}
              onChange={(e) => setDraft({ ...draft, jitterMs: Number(e.target.value) })}
              className="mt-1.5 h-1.5 w-full cursor-pointer accent-indigo-400"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">HTTP Crash Rate</span>
              <span className="font-mono font-semibold text-rose-400">{draft.failureRate}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={draft.failureRate}
              onChange={(e) => setDraft({ ...draft, failureRate: Number(e.target.value) })}
              className="mt-1.5 h-1.5 w-full cursor-pointer accent-rose-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Fault HTTP Code</span>
              <select
                value={draft.failureStatusCode}
                onChange={(e) =>
                  setDraft({ ...draft, failureStatusCode: Number(e.target.value) })
                }
                className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] text-slate-200 focus:border-amber-500 focus:outline-none"
              >
                {FAULT_CODES.map((fc) => (
                  <option key={fc.code} value={fc.code}>
                    {fc.label}
                  </option>
                ))}
              </select>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">
              Returned when crash roll triggers
            </p>
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">JSON Corruption</span>
              <span className="font-mono font-semibold text-amber-300">
                {draft.corruptJsonRate}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={draft.corruptJsonRate}
              onChange={(e) => setDraft({ ...draft, corruptJsonRate: Number(e.target.value) })}
              className="mt-1.5 h-1.5 w-full cursor-pointer accent-amber-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">Rate Limit (60s)</span>
              <span className="font-mono font-semibold text-purple-300">
                {draft.rateLimitPerMinute === 0 ? 'Unlimited' : `${draft.rateLimitPerMinute}/min`}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="60"
              step="2"
              value={draft.rateLimitPerMinute}
              onChange={(e) => setDraft({ ...draft, rateLimitPerMinute: Number(e.target.value) })}
              className="mt-1.5 h-1.5 w-full cursor-pointer accent-purple-400"
            />
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleProbeClick}
            disabled={isProbing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-white transition hover:border-sky-500/50 hover:bg-slate-700 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5 text-sky-400" />
            <span>{isProbing ? 'Probing...' : 'Send Single Probe'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectForSim(route.slug)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              isSelectedForSim
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700'
            }`}
          >
            <Zap className="h-3.5 w-3.5 text-amber-400" />
            <span>{isSelectedForSim ? 'Loaded in Simulator' : 'Load in Simulator'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={proxyPath}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 px-2.5 py-1.5 text-xs text-slate-400 transition hover:border-slate-700 hover:text-slate-200"
            title="Open live proxy URL directly in a browser tab"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          <button
            type="button"
            onClick={handleSaveConfig}
            disabled={!isDirty || isSaving}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              isDirty
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20 hover:bg-amber-400'
                : 'border border-slate-800 bg-slate-950/40 text-slate-500'
            }`}
          >
            <Save className="h-3.5 w-3.5" />
            <span>{isSaving ? 'Saving...' : isDirty ? 'Apply Policy' : 'Saved'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
