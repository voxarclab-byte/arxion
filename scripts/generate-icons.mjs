import sharp from "sharp";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();

const mark = (stroke, dot, strokeWidth) => `
  <path d="M18 68c0-18 13-34 32-34s32 16 32 34" fill="none" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linecap="round"/>
  <circle cx="50" cy="30" r="4.2" fill="${dot}"/>
  <path d="M32 76h36" stroke="${stroke}" stroke-width="${strokeWidth * 0.62}" stroke-linecap="round"/>
`;

function iconSvg({ maskable }) {
  const bg = maskable
    ? `<rect width="1024" height="1024" fill="#1a1714"/>`
    : `<rect width="1024" height="1024" rx="228" fill="#1a1714"/>`;
  const scale = maskable ? 7.2 : 8.4;
  const offset = (1024 - 100 * scale) / 2;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  ${bg}
  <g transform="translate(${offset} ${offset - (maskable ? 10 : 20)}) scale(${scale})">
    ${mark("#f4f1ea", "#c4a574", 4.4)}
  </g>
</svg>`;
}

function splashSvg() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732" viewBox="0 0 2732 2732">
  <rect width="2732" height="2732" fill="#f4f1ea"/>
  <g transform="translate(1166 1120) scale(4)">
    ${mark("#1a1714", "#7a3f22", 4.6)}
  </g>
  <text x="1366" y="1680" text-anchor="middle" font-family="Liberation Serif" font-size="120" fill="#1a1714">Arxion</text>
  <text x="1366" y="1780" text-anchor="middle" font-family="Liberation Sans" font-size="48" fill="#4e4940">What happened in AI today</text>
</svg>`;
}

function featureSvg() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500" viewBox="0 0 1024 500">
  <rect width="1024" height="500" fill="#f4f1ea"/>
  <g transform="translate(96 150) scale(2.15)">
    ${mark("#1a1714", "#7a3f22", 4.6)}
  </g>
  <text x="340" y="230" font-family="Liberation Serif" font-size="92" fill="#1a1714">Arxion</text>
  <text x="340" y="300" font-family="Liberation Sans" font-size="32" fill="#3a342c">What happened in AI today?</text>
  <text x="340" y="352" font-family="Liberation Sans" font-size="22" fill="#4e4940">Plain-language research, with the source attached.</text>
</svg>`;
}

async function png(svg, file, size) {
  const img = sharp(Buffer.from(svg));
  if (size) img.resize(size, size);
  await img.png().toFile(file);
}

await mkdir(path.join(root, "public/icons"), { recursive: true });
await mkdir(path.join(root, "resources"), { recursive: true });
await mkdir(path.join(root, "store"), { recursive: true });
await mkdir(path.join(root, "app"), { recursive: true });

const anyIcon = iconSvg({ maskable: false });
const maskIcon = iconSvg({ maskable: true });
const splash = splashSvg();

await png(anyIcon, path.join(root, "resources/icon.png"), 1024);
await png(splash, path.join(root, "resources/splash.png"), 2732);
await png(anyIcon, path.join(root, "app/icon.png"), 512);
await png(anyIcon, path.join(root, "app/apple-icon.png"), 180);
await png(anyIcon, path.join(root, "public/icons/icon-192.png"), 192);
await png(anyIcon, path.join(root, "public/icons/icon-512.png"), 512);
await png(maskIcon, path.join(root, "public/icons/icon-maskable-512.png"), 512);
await png(anyIcon, path.join(root, "public/icons/apple-touch-icon.png"), 180);
await png(anyIcon, path.join(root, "public/favicon.png"), 32);

const feature = featureSvg();
await writeFile(path.join(root, "store/feature-graphic.svg"), feature);
await sharp(Buffer.from(feature)).resize(1024, 500).png().toFile(path.join(root, "store/feature-graphic.png"));

await writeFile(path.join(root, "public/icons/mark.svg"), `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  ${mark("#1a1714", "#7a3f22", 4.6)}
</svg>`);

console.log("icons written");
