import CardShell from './CardShell';
import { formatNumber, isNumber, nonEmpty, voice } from '../format';

// The card meant for LinkedIn: the year in six tiles, each one only if its number exists.
export function recapTiles(data) {
  const t = data.totals || {};
  const lang = nonEmpty(data.languages) ? data.languages[0] : null;
  return [
    isNumber(t.contributions) && { value: formatNumber(t.contributions), label: 'contributions' },
    isNumber(t.commits) && { value: formatNumber(t.commits), label: 'commits' },
    data.streak?.length > 0 && { value: formatNumber(data.streak.length), label: "jours d'affilée" },
    isNumber(data.lines?.added) && { value: `+${formatNumber(data.lines.added)}`, label: 'lignes' },
    lang && { value: lang.name, label: 'langage n°1' },
    data.projectOfYear?.name && { value: data.projectOfYear.name, label: "projet de l'année" },
  ].filter(Boolean).slice(0, 6);
}

export default function RecapCard({ data }) {
  const tiles = recapTiles(data);
  return (
    <CardShell id="recap" data={data}>
      <h2 className="wc-title wc-title--huge k-slam">{`${voice(data, 'Mon', 'Ton')} ${data.year}`}</h2>
      {data.persona?.label && <p className="wc-sub k-wipe" style={{ '--i': 1 }}>{data.persona.label}</p>}
      <ul className="recap-tiles">
        {tiles.map((tile, k) => (
          <li key={tile.label} className={`recap-tile tile-${k} k-pop`} style={{ '--i': 2 + k }}>
            <span className="recap-value" style={{ '--fs': Math.min(130, Math.floor(420 / (tile.value.length * 0.6))) }}>
              {tile.value}
            </span>
            <span className="recap-label">{tile.label}</span>
          </li>
        ))}
      </ul>
    </CardShell>
  );
}
