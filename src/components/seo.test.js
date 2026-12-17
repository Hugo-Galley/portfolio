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
