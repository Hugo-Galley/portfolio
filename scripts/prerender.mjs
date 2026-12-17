#!/usr/bin/env node
/**
 * Pre-rendering script for the portfolio SPA.
 * 
 * Starts a local static server, uses Puppeteer to visit each route,
 * waits for React to render, then saves the rendered HTML back to /build.
 * This allows search engines to index the full content without executing JS.
 * 
 * Usage: node scripts/prerender.mjs (called automatically via postbuild)
 */

import puppeteer from 'puppeteer';
import { createServer } from 'http';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BUILD_DIR = join(__dirname, '..', 'build');
const PORT = 45678;

const ROUTES = [
  '/',
  '/cartography/',
  '/gmail-ai-sort/',
  '/sync-crd-crm/',
  '/phantom/',
  '/easyworkenv/',
  '/numera/',
  '/clean-feed/',
  '/wrapped/',
  '/wrapped/Hugo-Galley/',
];

/**
 * Simple static file server that serves from the build directory.
 * Falls back to index.html for SPA routing (like GitHub Pages does).
 */
function startServer() {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const url = req.url.split('?')[0];
      let filePath = join(BUILD_DIR, url);

      // Try the exact file, then index.html in that dir, then fallback to root index.html
      // a path without an extension is a route (test the URL: the build folder's own path may contain dots)
      if (!existsSync(filePath) || !url.split('/').pop().includes('.')) {
        const indexInDir = join(filePath, 'index.html');
        if (existsSync(indexInDir)) {
          filePath = indexInDir;
        } else {
          filePath = join(BUILD_DIR, 'index.html');
        }
      }

      try {
        const content = readFileSync(filePath);
        const ext = filePath.split('.').pop();
        const mimeTypes = {
          html: 'text/html',
          js: 'application/javascript',
          css: 'text/css',
          json: 'application/json',
          png: 'image/png',
          jpg: 'image/jpeg',
          webp: 'image/webp',
          ico: 'image/x-icon',
          svg: 'image/svg+xml',
          ttf: 'font/ttf',
          woff: 'font/woff',
          woff2: 'font/woff2',
        };
        res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
        res.end(content);
      } catch {
        res.writeHead(404);
        res.end('Not found');
      }
    });

    // Listen on port 0 to let OS assign an available free port
    server.listen(0, () => {
      const port = server.address().port;
      console.log(`📦 Static server running on http://localhost:${port}`);
      resolve({ server, port });
    });
  });
}

async function prerenderRoute(browser, route, port) {
  const page = await browser.newPage();

  // Block external requests (analytics, fonts, etc.) to speed up rendering
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    if (
      url.includes('analytics.galleyhugo.com') ||
      url.includes('fonts.googleapis.com') ||
      url.includes('fonts.gstatic.com') ||
      url.includes('cloudflareinsights.com')
    ) {
      req.abort();
    } else {
      req.continue();
    }
  });

  const url = `http://localhost:${port}${route}`;
  console.log(`  🔄 Pre-rendering ${route}...`);

  await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });

  // Wait a bit for React to fully render and Helmet to inject meta tags
  try {
    await page.waitForSelector('#root > *', { timeout: 20000 });
  } catch {
    await page.waitForSelector('#root', { timeout: 5000 });
  }
  await new Promise((r) => setTimeout(r, 800));

  // Adjacent text nodes (JSX like `{n} / {total}`) would be merged into one when the HTML is parsed
  // again, and hydration would no longer find them (React errors #425 then #418, the whole page
  // rendered again). Separate them with an empty comment, as React's own server rendering does.
  await page.evaluate((madeFor) => {
    const root = document.getElementById('root');
    if (!root) return;
    // src/hydration.js hydrates this HTML only at this address
    root.setAttribute('data-prerendered', madeFor);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    texts.forEach((t) => {
      if (t.nextSibling && t.nextSibling.nodeType === Node.TEXT_NODE) t.after(document.createComment(' '));
    });
  }, route);

  // Get the full rendered HTML
  let html = await page.content();

  // Clean up: remove any scripts injected by Cloudflare or other services at runtime
  html = html.replace(/<script[^>]*cloudflareinsights[^>]*>.*?<\/script>/gi, '');

  // Ensure the doctype is present
  if (!html.startsWith('<!')) {
    html = '<!DOCTYPE html>' + html;
  }

  // Save the pre-rendered HTML
  const trimmedRoute = route.replace(/^\/|\/$/g, '');
  const outputDir = trimmedRoute === '' ? BUILD_DIR : join(BUILD_DIR, trimmedRoute);
  if (trimmedRoute !== '') {
    mkdirSync(outputDir, { recursive: true });
  }

  const outputFile = trimmedRoute === ''
    ? join(BUILD_DIR, 'index.html')
    : join(outputDir, 'index.html');

  writeFileSync(outputFile, html, 'utf-8');
  console.log(`  ✅ Saved ${outputFile.replace(BUILD_DIR, '/build')}`);

  await page.close();
}

async function main() {
  console.log('\n🚀 Starting pre-rendering...\n');

  const { server, port } = await startServer();
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    for (const route of ROUTES) {
      await prerenderRoute(browser, route, port);
    }
    console.log(`\n✨ Pre-rendered ${ROUTES.length} pages successfully!\n`);
  } catch (error) {
    console.error('❌ Pre-rendering failed:', error);
    process.exit(1);
  } finally {
    await browser.close();
    server.close();
  }
}

main();
