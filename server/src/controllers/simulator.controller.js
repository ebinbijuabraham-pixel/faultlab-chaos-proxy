import { runBurstSimulation } from '../services/simulator.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const handleBurstSimulation = asyncHandler(async (req, res) => {
  const baseOrigin = `${req.protocol}://${req.get('host')}`;
  const report = await runBurstSimulation({
    baseOrigin,
    ...req.body,
  });

  res.json({
    success: true,
    data: report,
  });
});
