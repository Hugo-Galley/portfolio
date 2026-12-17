// The pre-rendered HTML of a page is only valid for the address it was made for. GitHub Pages
// answers an unknown address (/wrapped/<login>, a 404) with the home page's HTML: hydrating it
// would fail (React errors #418 and #423) and React would redraw everything anyway.
const clean = (path) => path.replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/';

export function shouldHydrate(root, pathname) {
  if (!root.hasChildNodes()) return false;
  const made = root.getAttribute('data-prerendered');
  return made === null || clean(made) === clean(pathname);
}
