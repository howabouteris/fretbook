// Renders public/favicon.svg into the PNG icons the PWA manifest and iOS need.
// Usage: node scripts/generate-icons.mjs   (requires Playwright + Chromium)
import { createRequire } from 'node:module';
// CommonJS require so a globally installed Playwright (NODE_PATH) is found too.
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const svg = await readFile(root + 'public/favicon.svg', 'utf8');
const targets = [
  { file: 'pwa-192.png', size: 192, pad: 0, bg: 'transparent' },
  { file: 'pwa-512.png', size: 512, pad: 0, bg: 'transparent' },
  { file: 'pwa-maskable-512.png', size: 512, pad: 0.12, bg: '#18181b' },
  { file: 'apple-touch-icon.png', size: 180, pad: 0, bg: '#18181b' },
];
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const t of targets) {
  const inner = Math.round(t.size * (1 - t.pad * 2));
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(
    `<body style="margin:0;display:grid;place-items:center;width:${t.size}px;height:${t.size}px;background:${t.bg}">` +
      svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `) +
      '</body>',
  );
  await page.screenshot({ path: root + 'public/' + t.file, omitBackground: t.bg === 'transparent' });
  console.log('wrote', t.file);
}
await browser.close();
