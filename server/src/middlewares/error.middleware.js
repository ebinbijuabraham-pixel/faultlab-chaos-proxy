import { ApiError } from '../utils/ApiError.js';

export function notFoundMiddleware(req, _res, next) {
  next(new ApiError(404, `Endpoint not found: ${req.method} ${req.originalUrl}`, 'ROUTE_NOT_FOUND'));
}

export function errorMiddleware(err, _req, res, _next) {
  if (res.headersSent) {
    return;
  }

  // Custom domain / validation errors
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
    });
  }

  // Mongoose duplicate key error (e.g., duplicate route slug)
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      success: false,
      error: {
        code: 'DUPLICATE_RESOURCE',
        message: `A proxy route with that ${field} already exists.`,
        details: err.keyValue || null,
      },
    });
  }

  // Mongoose validation error
  if (err?.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      success: false,
      error: {
        code: 'MONGOOSE_VALIDATION_ERROR',
        message: details[0]?.message || 'Database validation failed.',
        details,
      },
    });
  }

  // Mongoose CastError (invalid ObjectId)
  if (err?.name === 'CastError') {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_IDENTIFIER',
        message: `Invalid identifier for ${err.path}.`,
        details: null,
      },
    });
  }

  // Malformed JSON body
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON payload in request body.',
        details: null,
      },
    });
  }

  console.error('[Unhandled Server Error]', err);
  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected internal error occurred.',
      details: null,
    },
  });
}
