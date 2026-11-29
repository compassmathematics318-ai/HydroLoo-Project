import sharp from 'sharp';
import { readFile, mkdir } from 'node:fs/promises';
const svg = await readFile('public/logo.svg');
await mkdir('public/icons', { recursive: true });
for (const size of [192, 512])
  await sharp(svg).resize(size, size).png().toFile(`public/icons/icon-${size}.png`);
