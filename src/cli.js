import { Command, InvalidArgumentError } from 'commander';

function parsePort(value) {
  const port = Number(value);
  if (!/^\d+$/.test(value) || port < 1 || port > 65535) {
    throw new InvalidArgumentError('Port must be an integer between 1 and 65535.');
  }
  return port;
}

export function parseArgs(argv, { writeErr } = {}) {
  const program = new Command();
  program
    .name('inventory-service')
    .requiredOption('-H, --host <host>', 'address to listen on')
    .requiredOption('-p, --port <port>', 'port to listen on', parsePort)
    .requiredOption('-d, --photos-dir <dir>', 'directory for uploaded photos')
    .exitOverride();
  if (writeErr) program.configureOutput({ writeErr });
  program.parse(argv);
  const { host, port, photosDir } = program.opts();
  return { host, port, photosDir };
}
