import { Activity, Database, Plus, RotateCcw, ShieldAlert } from 'lucide-react';

export default function Navbar({ health, onOpenCreate, onResetSeed, isSeeding }) {
  const dbConnected = health?.database?.connected;
  const dbMode =
    health?.database?.mode === 'external-mongodb' ? 'MongoDB Server' : 'Embedded mongod';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400 shadow-inner">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-white">FaultLab</h1>
              <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                Chaos Proxy v1.0
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Live API Reverse-Proxy Fault Injector &amp; Client Resilience Lab
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${
              dbConnected
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                dbConnected ? 'animate-pulse bg-emerald-400' : 'bg-rose-400'
              }`}
            />
            <Database className="h-3.5 w-3.5 opacity-80" />
            <span>{dbConnected ? `Online · ${dbMode}` : 'API Disconnected'}</span>
          </div>

          <button
            type="button"
            onClick={onResetSeed}
            disabled={isSeeding}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 disabled:opacity-50"
            title="Restore default demo microservice routes and baseline telemetry"
          >
            <RotateCcw className={`h-3.5 w-3.5 ${isSeeding ? 'animate-spin' : ''}`} />
            <span>{isSeeding ? 'Seeding...' : 'Reset Demo Data'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 shadow-sm transition hover:bg-amber-400"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>New Proxy Route</span>
          </button>
        </div>
      </div>
    </header>
  );
}
