// @vitest-environment node
import { personalizePage, previewOf } from './page.mjs';
import { createHandler } from './index.mjs';

const HOME = `<html><head><title>Wrapped 2026 | Ton année sur GitHub en cartes - Hugo Galley</title>
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" data-rh="true">
<meta property="og:image" content="https://galleyhugo.com/og/wrapped-2026.png" data-rh="true">
<link rel="canonical" href="https://galleyhugo.com/wrapped/" data-rh="true">
<meta name="description" content="Entre ton pseudo GitHub" data-rh="true">
<meta property="og:title" content="Wrapped 2026 | Ton année" data-rh="true">
<meta property="og:description" content="Entre ton pseudo GitHub" data-rh="true">
<meta property="og:url" content="https://galleyhugo.com/wrapped/" data-rh="true">
<meta name="twitter:title" content="Wrapped 2026 | Ton année" data-rh="true">
<meta name="twitter:description" content="Entre ton pseudo GitHub" data-rh="true">
</head><body><div id="root" data-prerendered="/wrapped/"><main>home</main></div></body></html>`;

const N = new Intl.NumberFormat('fr-FR').format(2372);
const DATA = {
  year: 2026,
  user: { login: 'perber', name: 'Patrick <Erber>' },
  totals: { contributions: 2372 },
  streak: { length: 16 },
  languages: [{ name: 'Go' }],
};

describe('previewOf', () => {
  test('uses real numbers when the Wrapped is known', () => {
    expect(previewOf('perber', DATA)).toEqual({
      title: 'Le Wrapped 2026 de @perber',
      description: `${N} contributions, 16 jours d'affilée, Go en langage n°1. Son année sur GitHub en cartes, et la tienne ?`,
    });
  });
  test('stays generic otherwise', () => {
    expect(previewOf('perber', null).description).toBe("L'année 2026 de @perber sur GitHub, en cartes. Et la tienne ?");
  });
});

describe('personalizePage', () => {
  const page = personalizePage(HOME, 'perber', DATA);
  test('rewrites the title, description, address and indexing', () => {
    expect(page).toContain('<title>Le Wrapped 2026 de @perber</title>');
    expect(page).toContain('<meta property="og:title" content="Le Wrapped 2026 de @perber" data-rh="true">');
    expect(page).toContain(`<meta name="twitter:description" content="${N} contributions`);
    expect(page).toContain('<meta property="og:url" content="https://galleyhugo.com/wrapped/perber" data-rh="true">');
    expect(page).toContain('<link rel="canonical" href="https://galleyhugo.com/wrapped/perber" data-rh="true">');
    expect(page).toContain('<meta name="robots" content="noindex, follow" data-rh="true">');
  });
  test('keeps the Wrapped preview image and the page body', () => {
    expect(page).toContain('og/wrapped-2026.png');
    expect(page).toContain('<main>home</main>');
  });
  test('escapes what it writes', () => {
    const odd = personalizePage(HOME, 'perber', { ...DATA, languages: [{ name: 'C"<b>' }] });
    expect(odd).toContain('C&quot;&lt;b&gt;');
    expect(odd).not.toContain('C"<b>');
  });
});

describe('page route (galleyhugo.com/wrapped/*)', () => {
  const kv = (entries = {}) => ({ async get(k) { return entries[k] ?? null; }, async put() {} });
  const origin = vi.fn();
  const handler = createHandler({ originFetch: async (url) => {
    origin(url);
    return new Response(HOME, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  } });
  const env = (entries) => ({ CACHE: kv(entries), LIMITER: { async limit() { return { success: true }; } } });
  const get = (path, entries) => handler.fetch(new Request(`https://galleyhugo.com${path}`), env(entries));

  beforeEach(() => origin.mockClear());

  test('a visitor\'s page answers 200 with its own preview', async () => {
    const res = await get('/wrapped/perber', { '2026:perber': JSON.stringify({ status: 200, body: DATA }) });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/html');
    const html = await res.text();
    expect(html).toContain('<title>Le Wrapped 2026 de @perber</title>');
    expect(html).toContain(`${N} contributions`);
    // a fresh copy (the query changes every minute): after a deploy, GitHub Pages' cache would
    // otherwise hand an HTML whose script was just deleted
    expect(origin.mock.calls[0][0]).toMatch(/^https:\/\/galleyhugo\.com\/wrapped\/\?v=\d+$/);
  });

  test('works before the Wrapped is cached, without calling GitHub', async () => {
    const res = await get('/wrapped/someone/');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("L'année 2026 de @someone");
  });

  test('Hugo\'s page, the home and invalid logins go to GitHub Pages untouched', async () => {
    for (const path of ['/wrapped/', '/wrapped/Hugo-Galley/', '/wrapped/hugo-galley', '/wrapped/a--b', '/wrapped/x/y']) {
      origin.mockClear();
      const res = await get(path);
      expect(origin).toHaveBeenCalledTimes(1);
      expect(await res.text()).not.toContain('Le Wrapped 2026 de @');
    }
  });
});
