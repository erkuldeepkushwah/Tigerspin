import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const assets = path.join(publicDir, 'assets', 'icons');
const tigerAssets = path.join(publicDir, 'assets', 'tiger');
const loadingDir = path.join(publicDir, 'game-loading');
const arcadeArtDir = path.join(publicDir, 'arcade-art');
const characterPreviewDir = path.join(arcadeArtDir, 'characters');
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

const symbolSources = {
  orange: 'orange-fruit.png',
  jade: 'Jade Charm.png',
  packet: 'red-lucky-envelope.png',
  cracker: 'blue-firecrackers.png',
  bag: 'golden-coin-bag.png',
  wild: 'wild_tiger_transparent_50kb.png',
  egg: 'golden_egg_icon.png',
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

function writeArcadeArt(input, filename, width, quality = 82) {
  return sharp(input).rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality, effort: 5 })
    .toFile(path.join(arcadeArtDir, filename));
}

async function generateCabinetArt() {
  const board = sharp(path.join(tigerAssets, 'board.webp'));
  const { width } = await board.metadata();
  // Match the top area's REEL_TOP height in src/game/constants.ts.
  const top = await sharp(path.join(assets, 'top tiger baground.png'))
    .resize(width, 389, { fit: 'cover' }).png().toBuffer();
  // Extend the readout background across the wallet icon baked into the board.
  const readout = await board.clone().extract({ left: 58, top: 1077, width: 1, height: 38 })
    .resize(43, 38, { fit: 'fill', kernel: 'nearest' }).png().toBuffer();
  const cabinet = await board.composite([
    { input: top, left: 0, top: 0 },
    { input: readout, left: 10, top: 1077 },
  ]).png().toBuffer();
  await Promise.all([
    writeArcadeArt(cabinet, 'cabinet.webp', width, 84),
    writeArcadeArt(cabinet, 'cabinet-mobile.webp', 512),
  ]);
}

function writeCharacterPreview(slug) {
  const input = path.join(assets, 'dashbord', 'characters', slug, 'idle.png');
  return sharp(input).resize({ width: 192, withoutEnlargement: true })
    .png({ palette: true, quality: 85, effort: 5 })
    .toFile(path.join(characterPreviewDir, `${slug}.png`));
}

export async function generateArcadeAssets() {
  await Promise.all([
    fs.mkdir(loadingDir, { recursive: true }),
    fs.mkdir(characterPreviewDir, { recursive: true }),
  ]);
  for (const [slug, filename] of Object.entries(sources)) {
    const data = await compressLoadingArt(path.join(assets, 'game loding', filename));
    await Promise.all([
      fs.writeFile(path.join(loadingDir, `${slug}.webp`), data),
      writeArcadeArt(path.join(assets, 'game logo', `${slug}.png`), `${slug}.webp`, 320),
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
    writeArcadeArt(path.join(assets, 'top tiger.png'), 'avatar.webp', 144),
    generateCabinetArt(),
    ...[...Object.keys(sources), ...Object.keys(newLogoSources)].map(writeCharacterPreview),
    ...Object.entries(symbolSources).map(([symbol, filename]) => (
      writeArcadeArt(path.join(assets, filename), `symbol-${symbol}.webp`, 192, 84)
    )),
  ]);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await generateArcadeAssets();
}
