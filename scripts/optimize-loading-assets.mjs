import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const assets = path.join(publicDir, 'assets', 'icons');
const loadingDir = path.join(publicDir, 'game-loading');
const arcadeArtDir = path.join(publicDir, 'arcade-art');
const loadingLimit = 100_000;
const sources = {
  'fortune-tiger': 'fortune-tiger.png',
  'fortune-ox': 'fortune-ox.png',
  'fortune-rabbit': 'fortune-rabbit.png',
  'lucky-piggy': 'lucky-piggy.png',
  'fortune-mouse': 'fortune-mouse.png',
  'ganesha-fortune': 'ganesha-fortune.png',
  'hip-hoppanda': 'hip-hoppanda-2.png',
  'spaceman': 'spaceman.png',
  'olympian-temple': 'zeus.png',
};

const newLogoSources = {
  shanp: 'shanp.jpg',
  sheru: 'sheru.jpg',
  'kala-billa': 'kala-billa.jpg',
};

// Use the dedicated, already titled 9:16 source images without overlays or crops.
async function compressNewSplash(input) {
  const limit = 60_000;
  for (const width of [576, 480, 384, 288, 192]) {
    for (const quality of [82, 74, 66, 58, 48, 36]) {
      const data = await sharp(input).rotate()
        .resize({ width, height: Math.round(width * 16 / 9), fit: 'inside', withoutEnlargement: true })
        .webp({ quality, effort: 5 }).toBuffer();
      if (data.length <= limit) return data;
    }
  }
  throw new Error(`Unable to compress new loading artwork under ${limit} bytes: ${input}`);
}

async function compressLoadingArt(input) {
  for (const width of [640, 512, 384, 256]) {
    for (const quality of [86, 78, 70, 60, 48, 35]) {
      const data = await sharp(input).rotate()
        .resize({ width, height: Math.round(width * 16 / 9), fit: 'inside', withoutEnlargement: true })
        .webp({ quality, effort: 5 }).toBuffer();
      if (data.length <= loadingLimit) return data;
    }
  }
  throw new Error(`Unable to compress loading artwork under ${loadingLimit} bytes: ${input}`);
}

async function compressNewLogo(input) {
  const limit = 30_000;
  for (const width of [320, 256, 192, 144]) {
    for (const quality of [82, 72, 62, 50, 38]) {
      const data = await sharp(input).rotate().resize({ width, withoutEnlargement: true })
        .webp({ quality, effort: 5 }).toBuffer();
      if (data.length <= limit) return data;
    }
  }
  throw new Error(`Unable to compress game logo under ${limit} bytes: ${input}`);
}

function writeArcadeArt(source, filename, width, quality = 82) {
  return sharp(path.join(assets, source)).rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality, effort: 5 })
    .toFile(path.join(arcadeArtDir, filename));
}

export async function generateArcadeAssets() {
  await Promise.all([
    fs.mkdir(loadingDir, { recursive: true }),
    fs.mkdir(arcadeArtDir, { recursive: true }),
  ]);
  for (const [slug, filename] of Object.entries(sources)) {
    const data = await compressLoadingArt(path.join(assets, 'game loding', filename));
    await Promise.all([
      fs.writeFile(path.join(loadingDir, `${slug}.webp`), data),
      writeArcadeArt(path.join('game logo', `${slug}.png`), `${slug}.webp`, 320),
    ]);
    console.log('[loading artwork] ' + slug + ': ' + data.length + ' bytes');
  }
  for (const [slug, filename] of Object.entries(newLogoSources)) {
    const input = path.join(assets, 'game logo', filename);
    const [logo, splash] = await Promise.all([compressNewLogo(input), compressNewSplash(path.join(assets, 'game loding', filename))]);
    await Promise.all([
      fs.writeFile(path.join(arcadeArtDir, `${slug}.webp`), logo),
      fs.writeFile(path.join(loadingDir, `${slug}.webp`), splash),
    ]);
    console.log(`[new artwork] ${slug}: logo ${logo.length} bytes; splash ${splash.length} bytes`);
  }
  await Promise.all([
    writeArcadeArt('top tiger.png', 'avatar.webp', 144),
    writeArcadeArt('top tiger baground.png', 'top-background.webp', 1350, 84),
  ]);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await generateArcadeAssets();
}
