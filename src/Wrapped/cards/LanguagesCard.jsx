import CardShell, { Big } from './CardShell';
import { formatShare, scopeNote, waffle } from '../format';

// GitHub's own language colours (linguist), so the waffle reads like a repo's language bar.
const COLORS = {
  Python: '#3572A5', JavaScript: '#f1e05a', TypeScript: '#3178c6', Go: '#00ADD8', Swift: '#F05138',
  CSS: '#663399', HTML: '#e34c26', Shell: '#89e051', SQL: '#e38c00', Markdown: '#083fa1',
};
const FALLBACK = ['#f778ba', '#a371f7', '#3fb950', '#f0883e', '#4493f8'];
const colorOf = (name, k) => (name === 'Autres' ? '#30363d' : COLORS[name] || FALLBACK[k % FALLBACK.length]);

// 100 squares, one per percent of the lines written.
export default function LanguagesCard({ data }) {
  const parts = waffle(data.languages, 5);
  const squares = parts.flatMap((p, k) => Array.from({ length: p.squares }, () => k));
  const note = scopeNote(data);
  return (
    <CardShell id="languages" data={data}>
      <Big text={parts[0].name} max={230} className="lang-top" />
      <div className="langs">
        <div className="waffle" role="img" aria-label={parts.map((p) => `${p.name} ${formatShare(p.share)}`).join(', ')}>
          {squares.map((k, i) => (
            <span key={i} className="wc-sq" style={{ '--sq': colorOf(parts[k].name, k), '--c': (i % 10) + Math.floor(i / 10) }} />
          ))}
        </div>
        <ul className="langs-legend">
          {parts.map((p, k) => (
            <li key={p.name} className="k-up" style={{ '--i': 3 + k }}>
              <span className="wc-sq" style={{ '--sq': colorOf(p.name, k) }} aria-hidden="true" />
              <span className="langs-name">{p.name}</span>
              <span className="langs-share">{formatShare(p.share)}</span>
            </li>
          ))}
        </ul>
      </div>
      {note && <p className="wc-note k-up" style={{ '--i': 9 }}>{note}</p>}
    </CardShell>
  );
}
