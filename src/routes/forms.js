import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { methodNotAllowed } from '../middleware/errors.js';

const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public');

export function formsRouter() {
  const router = Router();
  for (const file of ['RegisterForm.html', 'SearchForm.html']) {
    router
      .route(`/${file}`)
      .get((req, res) => res.sendFile(path.join(publicDir, file)))
      .all(methodNotAllowed(['GET', 'HEAD']));
  }
  return router;
}
