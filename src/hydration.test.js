import { shouldHydrate } from './hydration';

const root = (html, path) => {
  const el = document.createElement('div');
  el.innerHTML = html;
  if (path !== undefined) el.setAttribute('data-prerendered', path);
  return el;
};

describe('shouldHydrate', () => {
  test('hydrates the page that was pre-rendered for this address', () => {
    expect(shouldHydrate(root('<main></main>', '/wrapped/'), '/wrapped')).toBe(true);
    expect(shouldHydrate(root('<main></main>', '/'), '/index.html')).toBe(true);
  });
  test('renders from scratch when the HTML belongs to another page (GitHub Pages 404 fallback)', () => {
    expect(shouldHydrate(root('<main></main>', '/'), '/wrapped/perber')).toBe(false);
    expect(shouldHydrate(root('<main></main>', '/wrapped/Hugo-Galley/'), '/wrapped/HUGO-galley')).toBe(false);
  });
  test('an empty root is rendered, never hydrated', () => {
    expect(shouldHydrate(root('', '/'), '/')).toBe(false);
  });
  test('an old pre-render without the marker is still hydrated', () => {
    expect(shouldHydrate(root('<main></main>'), '/')).toBe(true);
  });
});
