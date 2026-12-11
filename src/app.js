import fs from 'node:fs';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { parse as parseYaml } from 'yaml';
import { formsRouter } from './routes/forms.js';
import { inventoryRouter } from './routes/inventory.js';
import { searchRouter } from './routes/search.js';
import { errorHandler, methodNotAllowed, notFoundHandler } from './middleware/errors.js';

export function createApp({ repo, photoStore, openapiPath } = {}) {
  const app = express();
  app.use(express.json());
  app.use(formsRouter());
  app.use(inventoryRouter({ repo, photoStore }));
  app.use(searchRouter({ repo }));
  if (openapiPath) {
    const spec = parseYaml(fs.readFileSync(openapiPath, 'utf8'));
    app.use('/api-docs', (req, res, next) => (['GET', 'HEAD'].includes(req.method) ? next() : methodNotAllowed(['GET', 'HEAD'])(req, res, next)));
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(spec));
  }
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
