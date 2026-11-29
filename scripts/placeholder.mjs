// Generates a branded placeholder image (navy + name) for a project folder. Usage: node scripts/placeholder.mjs <folder> "<text>"
import sharp from 'sharp';
import { resolve } from 'node:path';
const [folder, text = 'Placeholder'] = process.argv.slice(2);
if (!folder) { console.error('usage: node scripts/placeholder.mjs <folder> "<text>"'); process.exit(1); }
const W = 1600, H = 1000;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="#0D1B2A"/>
  ${Array.from({ length: 9 }, (_, i) => `<line x1="${i * 200}" y1="0" x2="${i * 200}" y2="${H}" stroke="#1A3047" stroke-width="2"/>`).join('')}
  ${Array.from({ length: 6 }, (_, i) => `<line x1="0" y1="${i * 200}" x2="${W}" y2="${i * 200}" stroke="#1A3047" stroke-width="2"/>`).join('')}
  <rect x="80" y="${H - 180}" width="360" height="10" fill="#E8931A"/>
  <text x="${W - 80}" y="${H - 110}" font-family="IBM Plex Sans Hebrew, Arial, sans-serif" font-size="56" fill="#B3C2D2" text-anchor="end" direction="rtl">${text}</text>
  <text x="${W - 80}" y="${H - 50}" font-family="Arial, sans-serif" font-size="26" fill="#7C95AD" text-anchor="end" letter-spacing="6">PLACEHOLDER</text>
</svg>`;
await sharp(Buffer.from(svg)).png().toFile(resolve(folder, 'hero.png'));
console.log('wrote', resolve(folder, 'hero.png'));
