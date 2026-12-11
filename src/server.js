import 'dotenv/config';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CommanderError } from 'commander';
import { parseArgs } from './cli.js';
import { db } from './db/index.js';
import { createItemsRepo } from './db/itemsRepo.js';
import { createPhotoStore } from './storage/photoStore.js';
import { createApp } from './app.js';

let options;
try {
  options = parseArgs(process.argv);
} catch (err) {
  if (err instanceof CommanderError) process.exit(err.exitCode);
  throw err;
}
const { host, port, photosDir } = options;

fs.mkdirSync(photosDir, { recursive: true });

try {
  await db.one('SELECT 1');
  console.log('Connected to PostgreSQL');
} catch (err) {
  console.warn(`Warning: cannot connect to PostgreSQL: ${err.message}`);
}

const app = createApp({
  repo: createItemsRepo(db),
  photoStore: createPhotoStore(photosDir),
  openapiPath: fileURLToPath(new URL('../openapi.yaml', import.meta.url)),
});
app.listen(port, host, () => {
  console.log(`Server listening on http://${host}:${port}`);
  console.log(`Photos directory: ${photosDir}`);
});
