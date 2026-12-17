import CardShell from './CardShell';

const STACK = 12; // tallest column, in squares
const argmax = (a) => a.reduce((best, n, i) => (n > a[best] ? i : best), 0);

export default function HoursCard({ data }) {
  const { hours, persona } = data;
  const max = Math.max(...hours);
  const peak = argmax(hours);
  return (
    <CardShell id="hours" data={data}>
      <h2 className="wc-title wc-title--huge k-slam">{persona?.label || `Pic à ${peak}h`}</h2>
      {persona?.detail && <p className="wc-sub k-wipe" style={{ '--i': 2 }}>{persona.detail}</p>}
      <div className="hours" role="img" aria-label={`Commits par heure, pic à ${peak}h avec ${hours[peak]} commits`}>
        {hours.map((n, h) => {
          const squares = n > 0 ? Math.max(1, Math.round((n / max) * STACK)) : 0;
          return (
            <div key={h} className={`hours-col${h === peak ? ' is-peak' : ''}`}>
              {Array.from({ length: squares }, (_, k) => (
                <span key={k} className="wc-sq" style={{ '--c': h * 0.6 + k }} />
              ))}
              {h === peak && <span className="hours-peak">{`${h}h`}</span>}
            </div>
          );
        })}
        <div className="hours-axis" aria-hidden="true">
          {[0, 6, 12, 18].map((h) => <span key={h} style={{ gridColumn: h + 1 }}>{`${h}h`}</span>)}
        </div>
      </div>
      {data.timeZone && <p className="wc-note k-up" style={{ '--i': 4 }}>{`Heures en ${data.timeZone}`}</p>}
    </CardShell>
  );
}
