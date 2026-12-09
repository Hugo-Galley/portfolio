import CardShell, { Big } from './CardShell';
import { formatNumber, isNumber } from '../format';
import { CountUp } from '../motion';

export default function TotalsCard({ data }) {
  const t = data.totals;
  const small = [
    { value: t.commits, label: 'commits' },
    { value: t.prs, label: 'PR' },
    { value: t.activeDays, label: 'jours actifs' },
  ].filter((s) => isNumber(s.value));
  return (
    <CardShell id="totals" data={data}>
      <div className="totals-main">
        <Big text={formatNumber(t.contributions)} max={330}>
          <CountUp value={t.contributions} />
        </Big>
        <p className="wc-label k-wipe" style={{ '--i': 3 }}>contributions</p>
      </div>
      <ul className="stat-row">
        {small.map((s, k) => (
          <li key={s.label} className="k-up" style={{ '--i': 4 + k }}>
            <span className="wc-num"><CountUp value={s.value} delay={500 + k * 120} /></span>
            <span className="wc-label">{s.label}</span>
          </li>
        ))}
      </ul>
    </CardShell>
  );
}
