import express from 'express';
import { formsRouter } from './routes/forms.js';
import { inventoryRouter } from './routes/inventory.js';
import { searchRouter } from './routes/search.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';

// openapiPath is wired by a later task (Swagger UI).
// eslint-disable-next-line no-unused-vars
export function createApp({ repo, photoStore, openapiPath } = {}) {
  const app = express();
  app.use(express.json());
  app.use(formsRouter());
  app.use(inventoryRouter({ repo, photoStore }));
  app.use(searchRouter({ repo }));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
