import express from 'express';
import { formsRouter } from './routes/forms.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';

// repo, photoStore and openapiPath are wired by later tasks (inventory, search, Swagger UI).
// eslint-disable-next-line no-unused-vars
export function createApp({ repo, photoStore, openapiPath } = {}) {
  const app = express();
  app.use(express.json());
  app.use(formsRouter());
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
