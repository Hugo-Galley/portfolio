#!/usr/bin/env node
/**
 * The link preview image of the Wrapped pages (1200x630): the /wrapped home's title and cards,
 * without its form. Usage, with the site running (npm start):
 *   node scripts/wrapped/og-image.mjs [http://localhost:3000]
 * Writes public/og/wrapped-2026.png.
 */
import puppeteer from 'puppeteer';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'og', 'wrapped-2026.png');

const browser = await puppeteer.launch();
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
await page.goto(`${BASE}/wrapped`, { waitUntil: 'networkidle0' });
await page.addStyleTag({ content: `
  .wh-top, .ws-yourturn, .wh-fine { display: none !important; }
  .wrapped-home { grid-template-columns: 560px 520px !important; column-gap: 40px !important; align-content: center !important; padding: 0 40px !important; }
  .wh-hero { padding-top: 0 !important; min-height: 0 !important; }
  .wh-example { margin-top: 0 !important; align-self: center !important; }
  .wh-num { font-size: 13rem !important; }
` });
await page.evaluate(() => document.fonts.ready);
await new Promise((r) => setTimeout(r, 2500)); // the entrance animations
await page.screenshot({ path: OUT, type: 'png' });
await browser.close();
console.log(`Écrit : ${OUT}`);
