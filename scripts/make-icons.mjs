// Membuat ikon PNG (192, 512, maskable) dari assets/icons/icon.svg.
// Dipakai otomatis oleh workflow GitHub Pages; lokal: npm i --no-save sharp && node scripts/make-icons.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
// SHARP_DIR: folder node_modules tempat sharp terpasang (opsional)
const req = createRequire(path.join(process.env.SHARP_DIR || root, 'x.js'));
const sharp = req('sharp');
const dir = path.join(root, 'assets/icons');
const svg = fs.readFileSync(path.join(dir, 'icon.svg'), 'utf8');
await sharp(Buffer.from(svg)).resize(192, 192).png().toFile(path.join(dir, 'icon-192.png'));
await sharp(Buffer.from(svg)).resize(512, 512).png().toFile(path.join(dir, 'icon-512.png'));
const mask = svg.replace('rx="112"', 'rx="0"').replace('transform="translate(56 56) scale(10)"', 'transform="translate(106 106) scale(7.5)"').replace('cy="316" r="24"', 'cy="301" r="18"');
await sharp(Buffer.from(mask)).resize(512, 512).png().toFile(path.join(dir, 'icon-maskable-512.png'));
console.log('Ikon PNG dibuat di assets/icons');
