import CardShell, { Big } from './CardShell';
import { formatNumber } from '../format';

const DECIMAL = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

export default function HistoryCard({ data }) {
  // the last 5 years at most: more bars would not fit the card
  const h = data.history.slice(-5);
  const first = h[0];
  const last = h[h.length - 1];
  const max = Math.max(...h.map((y) => y.contributions), 1);
  // rounded down, never up
  const growth = first.contributions > 0 ? Math.floor((last.contributions / first.contributions) * 10) / 10 : null;
  return (
    <CardShell id="history" data={data}>
      {growth !== null && growth > 1 ? (
        <>
          <Big text={`×${DECIMAL.format(growth)}`} max={300} />
          <p className="wc-label wc-label--big k-wipe" style={{ '--i': 2 }}>{`depuis ${first.year}`}</p>
        </>
      ) : (
        <h2 className="wc-title k-wipe">{`De ${first.year} à ${last.year}`}</h2>
      )}
      <ol className="history" style={{ '--n': h.length }}>
        {h.map((y, k) => (
          <li key={y.year} className={y.year === last.year ? 'is-now' : ''} style={{ '--h': y.contributions / max, '--i': 2 + k }}>
            <span className="history-value">{formatNumber(y.contributions)}</span>
            <span className="history-bar" />
            <span className="history-year">{y.year}</span>
          </li>
        ))}
      </ol>
    </CardShell>
  );
}
