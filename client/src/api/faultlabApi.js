import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 25000,
});

function extractErrorMessage(err) {
  return (
    err?.response?.data?.error?.message ||
    err?.message ||
    'Unexpected network error communicating with FaultLab server.'
  );
}

export const faultlabApi = {
  async getHealth() {
    const { data } = await api.get('/health');
    return data;
  },

  async getRoutes() {
    const { data } = await api.get('/routes');
    return data.data;
  },

  async createRoute(payload) {
    try {
      const { data } = await api.post('/routes', payload);
      return data.data;
    } catch (err) {
      const wrapped = new Error(extractErrorMessage(err));
      wrapped.details = err?.response?.data?.error?.details || [];
      throw wrapped;
    }
  },

  async updateRoute(id, payload) {
    try {
      const { data } = await api.patch(`/routes/${id}`, payload);
      return data.data;
    } catch (err) {
      throw new Error(extractErrorMessage(err));
    }
  },

  async deleteRoute(id) {
    try {
      const { data } = await api.delete(`/routes/${id}`);
      return data;
    } catch (err) {
      throw new Error(extractErrorMessage(err));
    }
  },

  async getTelemetry({ routeSlug = '', outcome = '', limit = 40 } = {}) {
    const params = { limit };
    if (routeSlug) params.routeSlug = routeSlug;
    if (outcome) params.outcome = outcome;
    const { data } = await api.get('/telemetry', { params });
    return data.data;
  },

  async getTelemetryStats(routeSlug = '') {
    const params = routeSlug ? { routeSlug } : {};
    const { data } = await api.get('/telemetry/stats', { params });
    return data.data;
  },

  async clearTelemetry(routeSlug = '') {
    const params = routeSlug ? { routeSlug } : {};
    const { data } = await api.delete('/telemetry', { params });
    return data;
  },

  async runBurstSimulation(payload) {
    try {
      const { data } = await api.post('/simulator/burst', payload);
      return data.data;
    } catch (err) {
      throw new Error(extractErrorMessage(err));
    }
  },

  async seedDemoPresets() {
    const { data } = await api.post('/seed');
    return data;
  },

  async sendSingleProbe(slug) {
    const started = performance.now();
    const proxyBase = import.meta.env.VITE_PROXY_BASE_URL || '';
    const response = await axios.get(`${proxyBase}/proxy/${slug}`, {
      validateStatus: () => true,
      headers: {
        'x-faultlab-experiment': 'manual-probe',
      },
      timeout: 15000,
    });
    const clientElapsedMs = Math.round(performance.now() - started);

    return {
      slug,
      statusCode: response.status,
      outcome: response.headers['x-faultlab-outcome'] || 'UNKNOWN',
      corrupted: response.headers['x-faultlab-corrupted'] === 'true',
      injectedLatencyMs: Number(response.headers['x-faultlab-injected-latency'] || 0),
      totalServerMs: Number(response.headers['x-faultlab-total-ms'] || clientElapsedMs),
      clientElapsedMs,
      body: response.data,
    };
  },
};
