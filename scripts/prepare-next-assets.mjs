import { existsSync } from 'node:fs';
import { cp } from 'node:fs/promises';

for (const directory of ['arcade-art', 'game-loading']) {
  const source = new URL('../public/' + directory, import.meta.url);
  const destination = new URL('../public/assets/' + directory, import.meta.url);
  if (existsSync(source)) await cp(source, destination, { recursive: true, force: true });
}
