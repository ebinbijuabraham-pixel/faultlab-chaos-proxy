import { executeChaosProxyRequest } from '../services/chaosProxy.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const handleChaosProxy = asyncHandler(async (req, res) => {
  const { slug } = req.params;
  const wildcardSuffix = req.params[0] ? `/${req.params[0]}` : '/';
  const rawQueryIndex = req.originalUrl.indexOf('?');
  const queryString = rawQueryIndex !== -1 ? req.originalUrl.slice(rawQueryIndex + 1) : '';

  const result = await executeChaosProxyRequest({
    slug,
    pathSuffix: wildcardSuffix,
    queryString,
    method: req.method,
    headers: req.headers,
    body: req.body,
    activeHostHeader: req.get('host') || '',
    experimentTag: req.get('x-faultlab-experiment') || 'live',
  });

  Object.entries(result.headers || {}).forEach(([key, value]) => {
    res.setHeader(key, value);
  });

  if (result.isJson) {
    return res.status(result.statusCode).json(result.body);
  }

  if (result.contentType) {
    res.setHeader('Content-Type', result.contentType);
  }
  return res.status(result.statusCode).send(result.body);
});
