import { existsSync } from 'node:fs';
import { cp, readFile, readdir, writeFile, rename } from 'node:fs/promises';
import sharp from 'sharp';
import { generateArcadeAssets } from './optimize-loading-assets.mjs';

await generateArcadeAssets();

for (const directory of ['arcade-art', 'game-loading']) {
  const source = new URL('../public/' + directory, import.meta.url);
  const destination = new URL('../public/assets/' + directory, import.meta.url);
  if (existsSync(source)) await cp(source, destination, { recursive: true, force: true });
}

 
// Dragon Tiger only: enforce decimal KB limits, preserve aspect ratio and alpha.
// Skip compliant images to avoid repeated lossy recompression on subsequent builds.
const dragonTigerAssets = new URL('../public/assets/', import.meta.url);
async function enforceWebpLimit(file, limit) {
  const original = await readFile(file);
  if (original.length <= limit) {
    console.log('[Dragon Tiger assets] ' + file.pathname.split('/').pop() + ': ' + original.length + ' bytes (unchanged)');
    return;
  }
  const meta = await sharp(original, { animated: true }).metadata();
  if (!meta.width || !meta.height || meta.format !== 'webp') {
    throw new Error('Invalid Dragon Tiger WebP: ' + file.pathname);
  }
  // Keep full resolution first; reduce dimensions only if needed.
  for (const scale of [1, .9, .8, .7, .6, .5, .4, .3, .2]) {
    for (const quality of [88, 80, 72, 64, 56, 48, 40, 32, 24, 16]) {
      let pipeline = sharp(original, { animated: true });
      if (scale < 1) pipeline = pipeline.resize({ width: Math.max(1, Math.round(meta.width * scale)), withoutEnlargement: true });
      const data = await pipeline.webp({ quality, alphaQuality: 90, effort: 5 }).toBuffer();
      if (data.length > limit) continue;
      const temp = new URL(file.href + '.tmp');
      await writeFile(temp, data);
      await rename(temp, file);
      console.log('[Dragon Tiger assets] ' + file.pathname.split('/').pop() + ': ' + original.length + ' -> ' + data.length + ' bytes');
      return;
    }
  }
  throw new Error('Dragon Tiger asset exceeds ' + limit + ' bytes: ' + file.pathname);
}

for (const name of ['dragon-tiger-background.webp', 'tiger-emerge.webp']) {
  await enforceWebpLimit(new URL(name, dragonTigerAssets), 100_000);
}
const icons = new URL('PNG/', dragonTigerAssets);
for (const entry of await readdir(icons, { withFileTypes: true })) {
  if (entry.isFile() && entry.name.endsWith('.webp')) {
    await enforceWebpLimit(new URL(entry.name, icons), 25_000);
  }
}
