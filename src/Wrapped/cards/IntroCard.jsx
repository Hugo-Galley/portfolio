import CardShell from './CardShell';
import { nonEmpty, weekdayOf } from '../format';
import { levelsOf } from './HeatmapCard';

// The real calendar of the year, large, lighting up in a wave; the year lands below.
const COLS = 24;
export default function IntroCard({ data }) {
  const year = String(data.year);
  const days = nonEmpty(data.calendar) ? data.calendar : [];
  const level = levelsOf(days);
  const offset = days.length ? weekdayOf(days[0].date) : 0;
  return (
    <CardShell id="intro" data={data}>
      {days.length > 0 && (
        <div className="intro-grid" aria-hidden="true">
          {days.map((d, i) => {
            // read like text, one square per day: the wave runs from the top left corner
            const k = i + offset;
            return (
              <span
                key={d.date}
                className={`wc-sq lv${level(d.count)}`}
                style={{ gridColumn: (k % COLS) + 1, gridRow: Math.floor(k / COLS) + 1, '--c': (k % COLS) + Math.floor(k / COLS) }}
              />
            );
          })}
        </div>
      )}
      <p className="intro-kicker k-wipe" style={{ '--i': 4 }}>GitHub Wrapped</p>
      <h2 className="intro-year k-slam" aria-label={`GitHub Wrapped ${year}`}>
        <span>{year.slice(0, 2)}</span>
        <span>{year.slice(2)}</span>
      </h2>
    </CardShell>
  );
}
