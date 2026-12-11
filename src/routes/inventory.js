import { Router } from 'express';
import { AppError, methodNotAllowed } from '../middleware/errors.js';
import { uploadPhoto } from '../middleware/upload.js';
import { validateName, validateDescription, validatePatchBody, parseId } from '../utils/validators.js';
import { detectImageType } from '../utils/imageType.js';
import { baseUrlOf, serializeItem } from '../utils/serializer.js';

export function inventoryRouter({ repo, photoStore }) {
  const router = Router();

  router
    .route('/inventory')
    .get(async (req, res) => {
      const baseUrl = baseUrlOf(req);
      const rows = await repo.findAll();
      res.json(rows.map((row) => serializeItem(row, baseUrl)));
    })
    .post(uploadPhoto, async (req, res) => {
      // Only multipart bodies are accepted here; a JSON body parsed by express.json() is ignored.
      const body = (req.is('multipart/form-data') && req.body) || {};
      const name = validateName(body.name, { required: true });
      const description = validateDescription(body.description);

      let image = null;
      if (req.file) {
        image = detectImageType(req.file.buffer);
        if (!image) throw new AppError(400, 'VALIDATION_ERROR', 'Field "photo" must be a JPEG, PNG, GIF or WebP image');
      }

      const filename = image ? await photoStore.save(req.file.buffer, image.ext) : null;
      let row;
      try {
        row = await repo.create({ name, description, photoFilename: filename, photoMime: image?.mime ?? null });
      } catch (err) {
        await photoStore.remove(filename).catch(() => {});
        throw err;
      }
      res.status(201).location(`/inventory/${row.id}`).json(serializeItem(row, baseUrlOf(req)));
    })
    .all(methodNotAllowed(['GET', 'HEAD', 'POST']));

  router
    .route('/inventory/:id')
    .get(async (req, res) => {
      const row = await repo.findById(parseId(req.params.id));
      if (!row) throw new AppError(404, 'NOT_FOUND', 'Item not found');
      res.json(serializeItem(row, baseUrlOf(req)));
    })
    .patch(async (req, res) => {
      const id = parseId(req.params.id);
      // express.json() leaves req.body undefined unless Content-Type is application/json.
      const changes = validatePatchBody(req.is('application/json') ? req.body : undefined);
      const row = await repo.update(id, changes);
      if (!row) throw new AppError(404, 'NOT_FOUND', 'Item not found');
      res.json(serializeItem(row, baseUrlOf(req)));
    })
    .all(methodNotAllowed(['GET', 'HEAD', 'PATCH']));

  return router;
}
