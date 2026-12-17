#!/usr/bin/env node
/**
 * Photographs every available Wrapped card from the built site (build/), for LinkedIn:
 *   public/wrapped-2026/cards/<NN>-<id>.png   1080x1350 each
 *   public/wrapped-2026/wrapped-2026-carrousel.pdf   one 1080x1350 page per card, in order
 *
 * Usage: npm run build && npm run wrapped:export   (then build again to ship the new files)
 *
 * The cards come from the page itself (?export=all lists the available ones), so a card
 * whose data is missing is neither photographed nor put in the PDF.
 */

import puppeteer from 'puppeteer';
import { createServer } from 'http';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'fs';
import { dirname, extname, join, normalize } from 'path';
import { fileURLToPath } from 'url';
import { CARD_IDS, cardFileName, CARDS_DIR, PDF_PATH } from '../../src/Wrapped/cardIds.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BUILD_DIR = join(ROOT, 'build');
const PUBLIC_DIR = join(ROOT, 'public');
const OUT_CARDS = join(PUBLIC_DIR, CARDS_DIR);
const OUT_PDF = join(PUBLIC_DIR, PDF_PATH);
const ROUTE = '/wrapped/Hugo-Galley/';
const WIDTH = 1080;
const HEIGHT = 1350;

const MIME = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.pdf': 'application/pdf',
};

// Static server on build/, like GitHub Pages: a folder serves its index.html.
function startServer() {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const path = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
      let file = join(BUILD_DIR, path);
      if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
      if (!existsSync(file)) file = join(BUILD_DIR, 'index.html');
      res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
      res.end(readFileSync(file));
    });
    server.listen(0, () => resolve({ server, port: server.address().port }));
  });
}

async function openPage(browser, url) {
  const page = await browser.newPage();
  await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 });
  await page.setRequestInterception(true);
  page.on('request', (req) => (/analytics\.galleyhugo\.com|cloudflareinsights/.test(req.url()) ? req.abort() : req.continue()));
  page.on('pageerror', (err) => console.error(`  ⚠️  ${err.message}`));
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 });
  // set by the page once the export view is mounted and document.fonts.ready resolved
  await page.waitForSelector('.wrapped-export[data-ready="true"]', { timeout: 15000 });
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function main() {
  if (!existsSync(join(BUILD_DIR, ROUTE, 'index.html'))) {
    console.error('❌ build/wrapped/index.html introuvable : lance d\'abord `npm run build`.');
    process.exit(1);
  }

  const { server, port } = await startServer();
  const base = `http://localhost:${port}${ROUTE}`;
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox'] });

  try {
    // 1. the cards the data allows, in story order
    const all = await openPage(browser, `${base}?export=all`);
    const ids = await all.$$eval('.wrapped-card[data-card-id]', (els) => els.map((el) => el.dataset.cardId));
    if (ids.length === 0) throw new Error('aucune carte disponible (le JSON est-il généré ?)');
    console.log(`\n🃏 ${ids.length} cartes : ${ids.join(', ')}\n`);

    // 2. one PNG per card. Old PNGs of cards that are no longer available are removed,
    //    so the page never offers a download of numbers that are gone.
    mkdirSync(OUT_CARDS, { recursive: true });
    for (const f of readdirSync(OUT_CARDS)) {
      const id = f.replace(/^\d+-|\.png$/g, '');
      if (f.endsWith('.png') && CARD_IDS.includes(id) && !ids.includes(id)) rmSync(join(OUT_CARDS, f));
    }
    for (const id of ids) {
      const page = await openPage(browser, `${base}?export=1&card=${id}`);
      const card = await page.$('.wrapped-card');
      const box = await card.boundingBox();
      if (Math.round(box.width) !== WIDTH || Math.round(box.height) !== HEIGHT) {
        throw new Error(`carte ${id} en ${box.width}x${box.height}, attendu ${WIDTH}x${HEIGHT}`);
      }
      const file = join(OUT_CARDS, cardFileName(id));
      await card.screenshot({ path: file });
      console.log(`  ✅ ${file.replace(ROOT, '')}`);
      await page.close();
    }

    // 3. the carousel: every card stacked, one per page
    mkdirSync(dirname(OUT_PDF), { recursive: true });
    const pdf = await all.pdf({ width: `${WIDTH}px`, height: `${HEIGHT}px`, printBackground: true, pageRanges: `1-${ids.length}` });
    writeFileSync(OUT_PDF, pdf);
    const pages = (Buffer.from(pdf).toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    console.log(`  ✅ ${OUT_PDF.replace(ROOT, '')} (${pages} pages)`);
    if (pages !== ids.length) throw new Error(`le PDF a ${pages} pages pour ${ids.length} cartes`);

    console.log('\n✨ Export terminé. Relance `npm run build` pour publier ces fichiers.\n');
  } catch (err) {
    console.error('❌ Export échoué :', err.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
}

main();
