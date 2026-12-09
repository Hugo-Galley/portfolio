import CardShell from './CardShell';
import { formatDay, MONTHS_SHORT, weekdayOf } from '../format';
import { CountUp } from '../motion';

// Intensity 0..4 from the quartiles of the active days, as GitHub does: the one huge
// day would otherwise flatten every other day to the lightest square.
export function levelsOf(calendar) {
  const active = calendar.map((d) => d.count).filter((n) => n > 0).sort((a, b) => a - b);
  const q = (p) => active[Math.min(active.length - 1, Math.floor(p * active.length))];
  const [q1, q2, q3] = active.length ? [q(0.25), q(0.5), q(0.75)] : [0, 0, 0];
  return (n) => (n <= 0 ? 0 : n <= q1 ? 1 : n <= q2 ? 2 : n <= q3 ? 3 : 4);
}

const columnsOf = (days) => Math.ceil((days.length + weekdayOf(days[0].date)) / 7);

function HalfYear({ days, columns, level, inStreak, bestDate, firstCol }) {
  const offset = weekdayOf(days[0].date);
  const months = [];
  days.forEach((d, i) => {
    if (d.date.slice(8, 10) === '01') months.push({ m: Number(d.date.slice(5, 7)) - 1, col: Math.floor((i + offset) / 7) });
  });
  return (
    <div className="heat" style={{ '--cols': columns }}>
      <div className="heat-months" aria-hidden="true">
        {months.map(({ m, col }) => (
          <span key={m} style={{ gridColumn: col + 1 }}>{MONTHS_SHORT[m]}</span>
        ))}
      </div>
      <div className="heat-grid">
        {days.map((d, i) => {
          const col = Math.floor((i + offset) / 7);
          const cls = ['wc-sq', `lv${level(d.count)}`];
          if (inStreak(d.date)) cls.push('is-streak');
          if (d.date === bestDate) cls.push('is-best');
          return (
            <span
              key={d.date}
              className={cls.join(' ')}
              style={{ gridColumn: col + 1, gridRow: ((i + offset) % 7) + 1, '--c': firstCol + col }}
            />
          );
        })}
      </div>
    </div>
  );
}

export default function HeatmapCard({ data }) {
  const { calendar, streak, bestDay } = data;
  const level = levelsOf(calendar);
  const inStreak = (date) => streak?.length > 0 && date >= streak.start && date <= streak.end;
  const halves = [
    calendar.filter((d) => Number(d.date.slice(5, 7)) <= 6),
    calendar.filter((d) => Number(d.date.slice(5, 7)) > 6),
  ].filter((h) => h.length > 0);
  // both halves share one column width, so their squares are the same size
  const columns = Math.max(...halves.map(columnsOf));

  return (
    <CardShell id="heatmap" data={data} title="Jour après jour">
      <div className="heat-year" role="img" aria-label={`Calendrier des contributions ${data.year}, un carré par jour`}>
        {halves.map((days, k) => (
          <HalfYear key={k} days={days} columns={columns} level={level} inStreak={inStreak} bestDate={bestDay?.date} firstCol={k * columns} />
        ))}
      </div>
      <div className="heat-facts">
        {streak?.length > 0 && (
          <p className="k-up" style={{ '--i': 4 }}>
            <span className="wc-num"><CountUp value={streak.length} delay={700} /></span>
            <span className="wc-label">jours d'affilée</span>
          </p>
        )}
        {bestDay?.count > 0 && (
          <p className="k-up" style={{ '--i': 5 }}>
            <span className="wc-num"><CountUp value={bestDay.count} delay={850} /></span>
            <span className="wc-label">{`le ${formatDay(bestDay.date)}`}</span>
          </p>
        )}
      </div>
    </CardShell>
  );
}
