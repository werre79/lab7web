import { Router } from 'express';
import { AppError, methodNotAllowed } from '../middleware/errors.js';
import { parseId } from '../utils/validators.js';
import { baseUrlOf, serializeItem } from '../utils/serializer.js';

export function searchRouter({ repo }) {
  const router = Router();

  router
    .route('/search')
    .get(async (req, res) => {
      const id = parseId(req.query.id);
      const row = await repo.findById(id);
      if (!row) throw new AppError(404, 'NOT_FOUND', 'Item not found');
      // An unchecked checkbox is not sent by browsers, so presence means "on".
      const includePhoto = req.query.includePhoto !== undefined;
      res.json(serializeItem(row, baseUrlOf(req), { includePhoto }));
    })
    .all(methodNotAllowed(['GET', 'HEAD']));

  return router;
}
