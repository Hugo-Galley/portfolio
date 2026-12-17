import { seoFor } from './SeoManager';

describe('seoFor', () => {
  test('Hugo\'s Wrapped keeps its own title whatever the case of the address', () => {
    for (const path of ['/wrapped/Hugo-Galley', '/wrapped/HUGO-galley', '/wrapped/hugo-galley']) {
      const seo = seoFor(path, 'fr');
      expect(seo.title).toBe('Wrapped 2026 de Hugo Galley');
      expect(seo.noIndex).toBeFalsy();
    }
  });
  test('a visitor\'s Wrapped is never indexed', () => {
    const seo = seoFor('/wrapped/perber', 'fr');
    expect(seo.title).toContain('@perber');
    expect(seo.noIndex).toBe(true);
  });
  test('an unknown page is a not-found page', () => {
    expect(seoFor('/nope/x', 'en').noIndex).toBe(true);
  });
});

describe('the Wrapped preview image', () => {
  test('every /wrapped page shows the Wrapped image, the rest of the site keeps its own', () => {
    for (const path of ['/wrapped', '/wrapped/Hugo-Galley', '/wrapped/perber']) {
      expect(seoFor(path, 'fr').image).toEqual({
        url: 'https://galleyhugo.com/og/wrapped-2026.png',
        type: 'image/png',
        alt: expect.stringContaining('Wrapped 2026'),
      });
    }
    expect(seoFor('/', 'fr').image).toBeUndefined();
  });
});
