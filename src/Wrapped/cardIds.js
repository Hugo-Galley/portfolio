// Order of the cards, shared by the page (src/Wrapped/cards/index.js) and the export script
// (scripts/wrapped/export-cards.mjs), which cannot import JSX. The PNG of a card keeps its
// place in this list even when an earlier card is skipped: 03-heatmap.png is always the heatmap.
export const CARD_IDS = [
  'intro', 'totals', 'heatmap', 'lines', 'hours', 'project',
  'languages', 'opensource', 'history', 'recap',
];

export const cardFileName = (id) => `${String(CARD_IDS.indexOf(id) + 1).padStart(2, '0')}-${id}.png`;

export const CARDS_DIR = '/wrapped-2026/cards';
export const PDF_PATH = '/wrapped-2026/wrapped-2026-carrousel.pdf';

// Hugo's own login: /wrapped/<it> shows his full Wrapped (src/data), not the public-only version.
export const OWNER_LOGIN = 'Hugo-Galley';
