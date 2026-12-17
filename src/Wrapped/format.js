// Formatting shared by every card. Nothing here invents a number: it only shapes the JSON's.

const NUMBER = new Intl.NumberFormat('fr-FR');
const DECIMAL = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

export const formatNumber = (n) => NUMBER.format(n);
export const formatShare = (n) => `${DECIMAL.format(n)} %`;

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const WEEKDAYS_SHORT = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

// '2026-10-29' (or an ISO date-time) -> '29 octobre'. Read from the string itself, so the
// visitor's time zone never moves a day.
export function formatDay(iso) {
  const [, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d === 1 ? '1er' : d} ${MONTHS[m - 1]}`;
}

// Weekday of a 'YYYY-MM-DD' date, 0 = Monday (same convention as the JSON's weekdays).
export function weekdayOf(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

// Font size (in card pixels) for a big number so it fits `width`: Geist Black digits are ~0.6em wide.
export function fitSize(text, width, max) {
  return Math.min(max, Math.floor(width / (String(text).length * 0.6)));
}

// Language shares as 100 squares (largest remainder, so the total is exactly 100).
// Beyond `top` languages, the rest is grouped as "Autres".
export function waffle(languages, top = 5) {
  const head = languages.slice(0, top);
  const rest = languages.slice(top).reduce((s, l) => s + l.share, 0);
  const parts = head.map((l) => ({ name: l.name, share: l.share }));
  if (rest > 0) parts.push({ name: 'Autres', share: rest });
  const total = parts.reduce((s, p) => s + p.share, 0);
  const exact = parts.map((p) => (p.share / total) * 100);
  const cells = parts.map((p, i) => ({ ...p, squares: Math.floor(exact[i]) }));
  let left = 100 - cells.reduce((s, c) => s + c.squares, 0);
  exact
    .map((x, i) => ({ i, r: x - Math.floor(x) }))
    .sort((a, b) => b.r - a.r)
    .forEach(({ i }) => { if (left > 0) { cells[i].squares += 1; left -= 1; } });
  return cells;
}

export const nonEmpty = (a) => Array.isArray(a) && a.length > 0;
export const isNumber = (n) => typeof n === 'number' && Number.isFinite(n);

// A visitor's Wrapped (built by the Worker from public data) speaks to them: "Ton 2026".
// Hugo's own page keeps the first person.
export const isVisitor = (data) => data?.scope === 'public';
export const voice = (data, me, you) => (isVisitor(data) ? you : me);

// What a visitor's lines and languages were read from, or null on Hugo's page.
export function scopeNote(data) {
  if (!isVisitor(data) || !nonEmpty(data.lines?.repos)) return null;
  const n = data.lines.repos.length;
  const where = n === 1 ? 'dans ton repo public principal' : `dans tes ${n} plus gros repos publics`;
  return data.lines.capped ? `${where}, sur 200 commits max par mois et par repo` : where;
}
