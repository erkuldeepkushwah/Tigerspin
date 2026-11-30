import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const assets = path.join(publicDir, 'assets', 'icons');
const outDir = path.join(publicDir, 'game-loading');
const limit = 200000; // decimal 200 KB, including image container
const sources = {
  'fortune-tiger': 'fortune-tiger.png',
  'fortune-ox': 'fortune-ox.png',
  'fortune-rabbit': 'fortune-rabbit.png',
  'lucky-piggy': 'lucky-piggy.png',
  'candy-burst': null,
  'fortune-mouse': 'fortune-mouse.png',
  'ganesha-fortune': 'ganesha-fortune.png',
  'hip-hoppanda': 'hip-hoppanda-2.png',
  'fortune-pig': null,
  'spaceman': 'spaceman.png',
  'formosa-bear': null,
  'olympian-temple': 'zeus.png',
};
async function compress(input) {
  for (const width of [1080, 900, 768, 640, 512, 384, 256]) {
    for (const quality of [86, 78, 70, 60, 48, 35]) {
      const data = await sharp(input).rotate()
        .resize({ width, height: Math.round(width * 16 / 9), fit: 'inside', withoutEnlargement: true })
        .webp({ quality, effort: 5 }).toBuffer();
      if (data.length <= limit) return data;
    }
  }
  throw new Error('Unable to compress loading artwork under 200 KB: ' + input);
}
export async function generateLoadingAssets() {
  await fs.mkdir(outDir, { recursive: true });
  for (const [slug, filename] of Object.entries(sources)) {
    const input = path.join(assets, filename ? 'game loding' : 'game logo', filename ?? slug + '.png');
    const data = await compress(input);
    await fs.writeFile(path.join(outDir, slug + '.webp'), data);
    console.log('[loading artwork] ' + slug + ': ' + data.length + ' bytes');
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await generateLoadingAssets();
}
