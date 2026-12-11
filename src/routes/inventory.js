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
      if (!req.is('multipart/form-data')) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Request must be multipart/form-data');
      }
      const body = req.body || {};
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
    .delete(async (req, res) => {
      const row = await repo.remove(parseId(req.params.id));
      if (!row) throw new AppError(404, 'NOT_FOUND', 'Item not found');
      // The DB row is already gone, so a file-removal failure is logged rather than returned.
      await photoStore.remove(row.photo_filename).catch((err) => console.error(err));
      res.status(204).end();
    })
    .all(methodNotAllowed(['GET', 'HEAD', 'PATCH', 'DELETE']));

  router
    .route('/inventory/:id/photo')
    .get(async (req, res) => {
      const row = await repo.findById(parseId(req.params.id));
      if (!row) throw new AppError(404, 'NOT_FOUND', 'Item not found');
      if (!row.photo_filename) throw new AppError(404, 'PHOTO_NOT_FOUND', 'Item has no photo');
      // Headers go through sendFile options, so they are applied only when the file is really streamed.
      const options = { headers: { 'Content-Type': row.photo_mime, 'Cache-Control': 'no-cache' } };
      await new Promise((resolve, reject) => {
        res.sendFile(photoStore.pathOf(row.photo_filename), options, (err) => {
          if (!err) return resolve();
          if (err.code === 'ENOENT' && !res.headersSent) {
            return reject(new AppError(404, 'PHOTO_NOT_FOUND', 'Photo file is missing'));
          }
          reject(err);
        });
      });
    })
    .put(uploadPhoto, async (req, res) => {
      const id = parseId(req.params.id);
      const existing = await repo.findById(id);
      if (!existing) throw new AppError(404, 'NOT_FOUND', 'Item not found');
      if (!req.file) throw new AppError(400, 'VALIDATION_ERROR', 'Field "photo" is required');
      const image = detectImageType(req.file.buffer);
      if (!image) throw new AppError(400, 'VALIDATION_ERROR', 'Field "photo" must be a JPEG, PNG, GIF or WebP image');

      const filename = await photoStore.save(req.file.buffer, image.ext);
      let result;
      try {
        result = await repo.setPhoto(id, { filename, mime: image.mime });
      } catch (err) {
        await photoStore.remove(filename).catch(() => {});
        throw err;
      }
      if (!result) {
        await photoStore.remove(filename).catch(() => {});
        throw new AppError(404, 'NOT_FOUND', 'Item not found');
      }
      await photoStore.remove(result.oldFilename).catch((err) => console.error(err));
      res.json(serializeItem(result.item, baseUrlOf(req)));
    })
    .all(methodNotAllowed(['GET', 'HEAD', 'PUT']));

  return router;
}
