import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { ProxyRoute } from '../src/models/ProxyRoute.js';
import { TelemetryLog } from '../src/models/TelemetryLog.js';

const app = createApp();

describe('FaultLab Chaos Proxy & API Workflows', () => {
  before(async () => {
    await connectDatabase({ forceEmbedded: true });
  });

  beforeEach(async () => {
    await TelemetryLog.deleteMany({});
    await ProxyRoute.deleteMany({});
  });

  after(async () => {
    await disconnectDatabase();
  });

  it('GET /api/health reports connected database status', async () => {
    const res = await request(app).get('/api/health').expect(200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.database.connected, true);
  });

  it('rejects SSRF attempts targeting cloud metadata or arbitrary private IPs', async () => {
    const metadataRes = await request(app)
      .post('/api/routes')
      .send({
        name: 'Malicious Metadata Probe',
        slug: 'ssrf-probe',
        targetUrl: 'http://169.254.169.254/latest/meta-data/',
      })
      .expect(400);

    assert.equal(metadataRes.body.success, false);
    assert.equal(metadataRes.body.error.code, 'VALIDATION_ERROR');
    assert.match(metadataRes.body.error.message, /SSRF/i);

    const localPortProbeRes = await request(app)
      .post('/api/routes')
      .send({
        name: 'Arbitrary Local Port Probe',
        slug: 'local-probe',
        targetUrl: 'http://localhost:6379/secret',
      })
      .expect(400);

    assert.equal(localPortProbeRes.body.error.code, 'VALIDATION_ERROR');
  });

  it('rejects out-of-range fault probabilities and invalid ObjectIds', async () => {
    const invalidProb = await request(app)
      .post('/api/routes')
      .send({
        name: 'Bad Probability',
        slug: 'bad-prob',
        targetUrl: 'http://localhost:5000/api/sandbox/payments',
        faultConfig: {
          failureRate: 140,
        },
      })
      .expect(400);

    assert.equal(invalidProb.body.error.code, 'VALIDATION_ERROR');

    const invalidId = await request(app).get('/api/routes/not-a-valid-mongo-id').expect(400);
    assert.equal(invalidId.body.error.code, 'VALIDATION_ERROR');
  });

  it('proxies healthy requests cleanly when chaosEnabled is false or failureRate is 0', async () => {
    const createRes = await request(app)
      .post('/api/routes')
      .send({
        name: 'Healthy Payments Proxy',
        slug: 'healthy-payments',
        targetUrl: 'http://localhost:5000/api/sandbox/payments',
        chaosEnabled: false,
        faultConfig: {
          failureRate: 100,
          failureStatusCode: 503,
        },
      })
      .expect(201);

    assert.equal(createRes.body.data.slug, 'healthy-payments');

    const proxyRes = await request(app).get('/proxy/healthy-payments?currency=EUR').expect(200);
    assert.equal(proxyRes.headers['x-faultlab-outcome'], 'PASSED');
    assert.equal(proxyRes.body.status, 'SETTLED');
    assert.equal(proxyRes.body.currency, 'EUR');
  });

  it('injects deterministic HTTP 503 faults and latency when failureRate is 100%', async () => {
    const created = await request(app)
      .post('/api/routes')
      .send({
        name: 'Outage Payments Proxy',
        slug: 'outage-payments',
        targetUrl: 'http://localhost:5000/api/sandbox/payments',
        chaosEnabled: true,
        faultConfig: {
          latencyMs: 60,
          jitterMs: 0,
          failureRate: 100,
          failureStatusCode: 503,
        },
      })
      .expect(201);

    const started = Date.now();
    const faultRes = await request(app).get('/proxy/outage-payments').expect(503);
    const elapsed = Date.now() - started;

    assert.equal(faultRes.headers['x-faultlab-outcome'], 'FAULT_ERROR');
    assert.equal(faultRes.body.faultInjected, true);
    assert.ok(elapsed >= 50, `Expected >=50ms injected delay, got ${elapsed}ms`);

    // Partial update preserves existing latencyMs while toggling failureRate to 0 and corruptJsonRate to 100
    await request(app)
      .patch(`/api/routes/${created.body.data._id}`)
      .send({
        faultConfig: {
          failureRate: 0,
          corruptJsonRate: 100,
        },
      })
      .expect(200);

    const corruptRes = await request(app).get('/proxy/outage-payments').expect(200);
    assert.equal(corruptRes.headers['x-faultlab-outcome'], 'FAULT_CORRUPTED');
    assert.equal(corruptRes.headers['x-faultlab-corrupted'], 'true');
    assert.equal(corruptRes.body.__faultlabCorrupted, true);
  });

  it('enforces sliding-window rate limiting and computes telemetry stats accurately', async () => {
    await request(app)
      .post('/api/routes')
      .send({
        name: 'Strict Auth Quota',
        slug: 'strict-auth',
        targetUrl: 'http://localhost:5000/api/sandbox/auth-session',
        chaosEnabled: true,
        faultConfig: {
          rateLimitPerMinute: 2,
        },
      })
      .expect(201);

    await request(app).get('/proxy/strict-auth').expect(200);
    await request(app).get('/proxy/strict-auth').expect(200);
    const thirdRes = await request(app).get('/proxy/strict-auth').expect(429);
    assert.equal(thirdRes.headers['x-faultlab-outcome'], 'FAULT_RATE_LIMIT');

    const statsRes = await request(app).get('/api/telemetry/stats?routeSlug=strict-auth').expect(200);
    const { summary } = statsRes.body.data;
    assert.equal(summary.totalRequests, 3);
    assert.equal(summary.passedCount, 2);
    assert.equal(summary.rateLimitedCount, 1);
    assert.equal(summary.survivalRate, 66.7);
  });

  it('returns HTTP 404 PROXY_ROUTE_NOT_FOUND when hitting an unconfigured proxy slug', async () => {
    const res = await request(app).get('/proxy/non-existent-service').expect(404);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'PROXY_ROUTE_NOT_FOUND');
  });

  it('executes burst traffic simulation and records retry metrics', async () => {
    await request(app)
      .post('/api/routes')
      .send({
        name: 'Burst Target',
        slug: 'burst-target',
        targetUrl: 'http://localhost:5000/api/sandbox/inventory',
        chaosEnabled: false,
      })
      .expect(201);

    const simRes = await request(app)
      .post('/api/simulator/burst')
      .send({
        slug: 'burst-target',
        requestCount: 6,
        concurrency: 3,
        maxRetries: 1,
        clientTimeoutMs: 3000,
      })
      .expect(200);

    assert.equal(simRes.body.data.metrics.totalOperations, 6);
    assert.equal(simRes.body.data.metrics.effectiveSurvivalRate, 100);
  });
});
