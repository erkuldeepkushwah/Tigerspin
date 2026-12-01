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

const newGameTitles = { shanp: 'SHANP', sheru: 'SHERU', 'kala-billa': 'KALA BILLA' };

// Dedicated 9:16 portrait loading artwork; preserve the character and add the game title.
async function compressNamedSplash(input, title) {
  const width = 576;
  const height = 1024;
  const photo = await sharp(input).rotate()
    .resize({ width, height: 800, fit: 'inside' })
    .toBuffer({ resolveWithObject: true });
  const background = await sharp(input).rotate()
    .resize(width, height, { fit: 'cover' })
    .blur(28).modulate({ brightness: 0.6 }).toBuffer();
  const edge = photo.info.height;
  const fadeStart = Math.max(0, edge - 125);
  const titleY = Math.min(840, Math.max(750, edge + 112));
  const fontSize = title.length > 8 ? 76 : 92;
  const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="576" height="1024" viewBox="0 0 576 1024">
    <defs>
      <linearGradient id="fade" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stop-color="#17052f" stop-opacity="0"/>
        <stop offset="1" stop-color="#17052f"/>
      </linearGradient>
      <linearGradient id="gold" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stop-color="#fff8c8"/><stop offset="0.5" stop-color="#ffdf70"/><stop offset="1" stop-color="#ff9822"/>
      </linearGradient>
    </defs>
    <rect x="0" y="${fadeStart}" width="576" height="${edge - fadeStart}" fill="url(#fade)"/>
    <rect x="0" y="${edge}" width="576" height="${height - edge}" fill="#17052f"/>
    <text x="288" y="${titleY + 6}" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-weight="900" font-size="${fontSize}" font-style="italic" fill="#080316" stroke="#080316" stroke-width="8" letter-spacing="-2">${title}</text>
    <text x="288" y="${titleY}" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-weight="900" font-size="${fontSize}" font-style="italic" fill="url(#gold)" stroke="#54206c" stroke-width="5" paint-order="stroke" letter-spacing="-2">${title}</text>
  </svg>`);
  const composed = await sharp(background).composite([
    { input: photo.data, top: 0, left: Math.round((width - photo.info.width) / 2) },
    { input: overlay },
  ]).png().toBuffer();
  for (const w of [576, 432, 288]) {
    for (const quality of [86, 78, 70, 60, 48, 35]) {
      const data = await sharp(composed).resize(w, Math.round(w * 16 / 9))
        .webp({ quality, effort: 5 }).toBuffer();
      if (data.length <= loadingLimit) return data;
    }
  }
  throw new Error(`Unable to compress named loading art under ${loadingLimit} bytes: ${input}`);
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
    const [logo, splash] = await Promise.all([compressNewLogo(input), compressNamedSplash(input, newGameTitles[slug])]);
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
