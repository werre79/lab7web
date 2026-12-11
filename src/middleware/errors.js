import multer from 'multer';

export class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
  }
}

export function notFoundHandler(req, res, next) {
  next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.path} not found`));
}

export function methodNotAllowed(methods) {
  const allow = methods.join(', ');
  return (req, res, next) => {
    res.set('Allow', allow);
    next(new AppError(405, 'METHOD_NOT_ALLOWED', `Method ${req.method} is not allowed, use: ${allow}`));
  };
}

// Express recognizes an error handler by its 4 parameters, so `next` must stay even if unused.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  res.type('application/json');
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Request body is not valid JSON' } });
  }
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Photo is larger than 5 MB' } });
    }
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: `Invalid file upload: ${err.message}` } });
  }
  // Client errors from Express/body-parser/send (e.g. too large JSON, unknown charset, bad Range).
  if (err?.expose === true && err.status >= 400 && err.status < 500) {
    if (err.status === 413) {
      return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' } });
    }
    const status = err.status === 416 ? 416 : 400;
    return res.status(status).json({ error: { code: 'VALIDATION_ERROR', message: 'Request cannot be processed' } });
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
}
