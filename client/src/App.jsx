import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { faultlabApi } from './api/faultlabApi';
import BurstSimulatorPanel from './components/BurstSimulatorPanel';
import CreateRouteModal from './components/CreateRouteModal';
import KpiMetricsBar from './components/KpiMetricsBar';
import Navbar from './components/Navbar';
import RouteControlCard from './components/RouteControlCard';
import TelemetryConsole from './components/TelemetryConsole';

export default function App() {
  const [health, setHealth] = useState(null);
  const [routes, setRoutes] = useState([]);
  const [stats, setStats] = useState(null);
  const [logs, setLogs] = useState([]);
  const [selectedSimSlug, setSelectedSimSlug] = useState('');
  const [simReport, setSimReport] = useState(null);
  const [probeResult, setProbeResult] = useState(null);

  const [filterSlug, setFilterSlug] = useState('');
  const [filterOutcome, setFilterOutcome] = useState('');

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const refreshTelemetryAndStats = useCallback(async () => {
    setIsLoadingLogs(true);
    try {
      const [statsData, logsData] = await Promise.all([
        faultlabApi.getTelemetryStats(filterSlug),
        faultlabApi.getTelemetry({ routeSlug: filterSlug, outcome: filterOutcome, limit: 45 }),
      ]);
      setStats(statsData);
      setLogs(logsData);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setIsLoadingLogs(false);
    }
  }, [filterSlug, filterOutcome]);

  const loadInitialRoutesAndHealth = useCallback(async () => {
    try {
      const [healthData, routesData] = await Promise.all([
        faultlabApi.getHealth(),
        faultlabApi.getRoutes(),
      ]);
      setHealth(healthData);
      setRoutes(routesData);
      if (routesData.length > 0) {
        setSelectedSimSlug((prev) => prev || routesData[0].slug);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, []);

  useEffect(() => {
    loadInitialRoutesAndHealth();
  }, [loadInitialRoutesAndHealth]);

  useEffect(() => {
    refreshTelemetryAndStats();
  }, [refreshTelemetryAndStats]);

  const handleCreateRoute = async (payload) => {
    const created = await faultlabApi.createRoute(payload);
    setRoutes((prev) => [created, ...prev]);
    setSelectedSimSlug(created.slug);
    showToast(`Created chaos route /proxy/${created.slug}`);
  };

  const handleUpdateRoute = async (id, payload) => {
    try {
      const updated = await faultlabApi.updateRoute(id, payload);
      setRoutes((prev) => prev.map((r) => (r._id === id ? updated : r)));
      showToast(`Updated chaos policy for /proxy/${updated.slug}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteRoute = async (route) => {
    try {
      await faultlabApi.deleteRoute(route._id);
      setRoutes((prev) => prev.filter((r) => r._id !== route._id));
      if (selectedSimSlug === route.slug) {
        setSelectedSimSlug('');
      }
      await refreshTelemetryAndStats();
      showToast(`Deleted /proxy/${route.slug}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSendProbe = async (slug) => {
    try {
      const probe = await faultlabApi.sendSingleProbe(slug);
      setProbeResult(probe);
      await refreshTelemetryAndStats();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRunSimulation = async (simPayload) => {
    setIsSimulating(true);
    try {
      const report = await faultlabApi.runBurstSimulation(simPayload);
      setSimReport(report);
      await refreshTelemetryAndStats();
      showToast(
        `Burst complete: ${report.metrics.effectiveSurvivalRate}% effective survival (${report.metrics.totalHttpAttempts} HTTP calls)`
      );
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setIsSimulating(false);
    }
  };

  const handleResetSeed = async () => {
    setIsSeeding(true);
    try {
      await faultlabApi.seedDemoPresets();
      setSimReport(null);
      setProbeResult(null);
      const freshRoutes = await faultlabApi.getRoutes();
      setRoutes(freshRoutes);
      if (freshRoutes.length > 0) setSelectedSimSlug(freshRoutes[0].slug);
      await refreshTelemetryAndStats();
      showToast('Restored default DevOps chaos routes and baseline telemetry.');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setIsSeeding(false);
    }
  };

  const handleClearLogs = async () => {
    try {
      await faultlabApi.clearTelemetry(filterSlug);
      await refreshTelemetryAndStats();
      showToast('Telemetry logs cleared.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const routeStatsMap = new Map((stats?.byRoute || []).map((item) => [item.routeSlug, item]));

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar
        health={health}
        onOpenCreate={() => setIsCreateOpen(true)}
        onResetSeed={handleResetSeed}
        isSeeding={isSeeding}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-slate-700 bg-slate-900/95 px-4 py-3 text-xs shadow-2xl">
          {toast.type === 'error' ? (
            <AlertCircle className="h-4 w-4 text-rose-400" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          )}
          <span className="font-medium text-slate-100">{toast.message}</span>
        </div>
      )}

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Top Aggregated KPI Bar */}
        <KpiMetricsBar stats={stats} />

        {/* Instant Single-Probe Inspector Banner */}
        {probeResult && (
          <div className="rounded-2xl border border-sky-500/35 bg-slate-900/90 p-4 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-md bg-sky-500/15 px-2 py-0.5 font-mono font-semibold text-sky-300">
                  LIVE PROBE
                </span>
                <span className="font-mono font-bold text-amber-300">/proxy/{probeResult.slug}</span>
                <span className="font-mono text-slate-300">→ HTTP {probeResult.statusCode}</span>
                <span
                  className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    probeResult.outcome === 'PASSED'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {probeResult.outcome}
                </span>
                <span className="font-mono text-slate-400">
                  ({probeResult.totalServerMs}ms total · +{probeResult.injectedLatencyMs}ms chaos delay)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setProbeResult(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <pre className="mt-2.5 max-h-40 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-slate-200">
              {typeof probeResult.body === 'object'
                ? JSON.stringify(probeResult.body, null, 2)
                : String(probeResult.body)}
            </pre>
          </div>
        )}

        {/* Main 2-Column Chaos Control Room + Burst Resilience Simulator */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white">Chaos Proxy Routes</h2>
                <p className="text-xs text-slate-400">
                  Configure live latency, jitter, HTTP crashes, JSON corruption, and rate-limit quotas per service
                </p>
              </div>
              <span className="font-mono text-xs text-slate-400">{routes.length} active targets</span>
            </div>

            {routes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center">
                <p className="text-sm font-medium text-slate-300">No proxy routes configured yet.</p>
                <p className="mt-1 text-xs text-slate-500">
                  Click &quot;Reset Demo Data&quot; or &quot;New Proxy Route&quot; in the top bar to start injecting chaos.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {routes.map((route) => (
                  <RouteControlCard
                    key={route._id}
                    route={route}
                    routeStats={routeStatsMap.get(route.slug)}
                    isSelectedForSim={selectedSimSlug === route.slug}
                    onUpdateRoute={handleUpdateRoute}
                    onDeleteRoute={handleDeleteRoute}
                    onSendProbe={handleSendProbe}
                    onSelectForSim={(slug) => setSelectedSimSlug(slug)}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="lg:sticky lg:top-20 lg:col-span-4">
            <BurstSimulatorPanel
              routes={routes}
              selectedSlug={selectedSimSlug}
              onChangeSlug={setSelectedSimSlug}
              onRunSimulation={handleRunSimulation}
              isSimulating={isSimulating}
              simReport={simReport}
            />
          </div>
        </div>

        {/* Bottom Request Audit & Payload Console */}
        <TelemetryConsole
          logs={logs}
          routes={routes}
          filterSlug={filterSlug}
          filterOutcome={filterOutcome}
          onChangeFilterSlug={setFilterSlug}
          onChangeFilterOutcome={setFilterOutcome}
          onRefresh={refreshTelemetryAndStats}
          onClearLogs={handleClearLogs}
          isLoading={isLoadingLogs}
        />
      </main>

      <CreateRouteModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreate={handleCreateRoute}
      />
    </div>
  );
}
