import { Router } from 'express';
import { AppError, methodNotAllowed } from '../middleware/errors.js';
import { uploadPhoto } from '../middleware/upload.js';
import { validateName, validateDescription } from '../utils/validators.js';
import { detectImageType } from '../utils/imageType.js';
import { baseUrlOf, serializeItem } from '../utils/serializer.js';

export function inventoryRouter({ repo, photoStore }) {
  const router = Router();

  router
    .route('/inventory')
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
    .all(methodNotAllowed(['POST']));

  return router;
}
