import { Router } from 'express';

const router = Router();

/**
 * Built-in mock microservices so FaultLab works 100% out-of-the-box without external servers.
 */
router.all('/payments', (req, res) => {
  res.json({
    service: 'payments-ledger-v2',
    transactionId: `txn_${Math.random().toString(36).slice(2, 10)}`,
    status: 'SETTLED',
    amount: req.body?.amount ?? 149.99,
    currency: req.query.currency || 'USD',
    verifiedChecksum: true,
    processedAt: new Date().toISOString(),
  });
});

router.get('/inventory', (_req, res) => {
  res.json({
    service: 'cloud-gpu-inventory',
    sku: 'NVIDIA-H100-80GB',
    region: 'ap-south-1',
    availableNodes: 18,
    spotPriceUsdPerHr: 2.85,
    clusterHealthy: true,
  });
});

router.get('/auth-session', (_req, res) => {
  res.json({
    service: 'zero-trust-identity',
    sessionActive: true,
    role: 'sre-operator',
    mfaEnforced: true,
    ttlSeconds: 3600,
  });
});

export default router;
