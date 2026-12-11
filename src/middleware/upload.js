import multer from 'multer';
import { AppError } from './errors.js';

const single = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
}).single('photo');

// MulterError is mapped by errorHandler; any other parser error (busboy: missing boundary,
// truncated body, ...) is a malformed request, i.e. a client error.
export function uploadPhoto(req, res, next) {
  single(req, res, (err) => {
    if (!err || err instanceof multer.MulterError || err instanceof AppError) return next(err);
    next(new AppError(400, 'VALIDATION_ERROR', `Malformed multipart request: ${err.message}`));
  });
}
