import { useState } from 'react';
import { AlertCircle, ShieldAlert, X } from 'lucide-react';

const QUICK_TARGETS = [
  {
    label: 'Sandbox Payments',
    name: 'Checkout Payments Proxy',
    slug: 'checkout-payments',
    url: 'http://localhost:5000/api/sandbox/payments',
  },
  {
    label: 'Sandbox GPU Stock',
    name: 'GPU Node Allocator',
    slug: 'gpu-allocator',
    url: 'http://localhost:5000/api/sandbox/inventory',
  },
  {
    label: 'JSONPlaceholder Posts',
    name: 'External Posts Feed',
    slug: 'external-posts',
    url: 'https://jsonplaceholder.typicode.com/posts/1',
  },
  {
    label: 'Test SSRF Guard (Blocked)',
    name: 'AWS Metadata SSRF Test',
    slug: 'aws-metadata-test',
    url: 'http://169.254.169.254/latest/meta-data/',
    isSecurityDemo: true,
  },
];

export default function CreateRouteModal({ isOpen, onClose, onCreate }) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [targetUrl, setTargetUrl] = useState('http://localhost:5000/api/sandbox/payments');
  const [description, setDescription] = useState('');
  const [latencyMs, setLatencyMs] = useState(150);
  const [failureRate, setFailureRate] = useState(25);
  const [corruptJsonRate, setCorruptJsonRate] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const toSlug = (text) =>
    text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 45);

  const handleNameChange = (val) => {
    setName(val);
    if (!slug || slug === toSlug(name)) {
      setSlug(toSlug(val));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      await onCreate({
        name,
        slug,
        targetUrl,
        description,
        chaosEnabled: true,
        faultConfig: {
          latencyMs: Number(latencyMs),
          jitterMs: 100,
          failureRate: Number(failureRate),
          failureStatusCode: 503,
          corruptJsonRate: Number(corruptJsonRate),
          rateLimitPerMinute: 0,
        },
      });
      setName('');
      setSlug('');
      setDescription('');
      onClose();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white">Create Chaos Proxy Route</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3">
          <p className="text-[11px] font-medium text-slate-400">Quick-Fill Target Templates:</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {QUICK_TARGETS.map((qt) => (
              <button
                key={qt.label}
                type="button"
                onClick={() => {
                  setName(qt.name);
                  setSlug(qt.slug);
                  setTargetUrl(qt.url);
                  setErrorMsg('');
                }}
                className={`rounded-md border px-2 py-1 text-[11px] transition ${
                  qt.isSecurityDemo
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                    : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-500/40'
                }`}
              >
                {qt.isSecurityDemo && <ShieldAlert className="mr-1 inline h-3 w-3" />}
                {qt.label}
              </button>
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">Service Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Order Billing Service"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Proxy Route Slug</label>
              <div className="mt-1 flex items-center rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs">
                <span className="font-mono text-slate-500">/proxy/</span>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase())}
                  placeholder="order-billing"
                  className="w-full bg-transparent font-mono text-amber-300 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Upstream Target URL</label>
            <input
              type="text"
              required
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://api.example.com/v1/resource"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Protected by SSRF Guard (blocks private IPs &amp; cloud metadata; allows /api/sandbox/*).
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional hypothesis (e.g. Verify checkout UI handles 503 retries)"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div>
              <label className="block text-[11px] text-slate-400">Latency (ms)</label>
              <input
                type="number"
                min="0"
                max="10000"
                value={latencyMs}
                onChange={(e) => setLatencyMs(e.target.value)}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400">503 Crash (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={failureRate}
                onChange={(e) => setFailureRate(e.target.value)}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400">Corrupt JSON (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={corruptJsonRate}
                onChange={(e) => setCorruptJsonRate(e.target.value)}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {isSubmitting ? 'Creating...' : 'Create Proxy Route'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
