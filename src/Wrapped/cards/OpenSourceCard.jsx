import CardShell, { Big } from './CardShell';
import { formatNumber } from '../format';
import { CountUp } from '../motion';

// Purple, the colour GitHub gives a merged pull request.
export default function OpenSourceCard({ data }) {
  const list = data.openSource;
  const merged = list.reduce((s, r) => s + (r.merged || 0), 0);
  return (
    <CardShell id="opensource" data={data}>
      <Big text={formatNumber(merged)} max={420}>
        <CountUp value={merged} />
      </Big>
      <p className="wc-label wc-label--big k-wipe" style={{ '--i': 2 }}>PR mergées dans l'open source</p>
      <ul className="wos-list">
        {list.filter((r) => r.merged > 0).slice(0, 4).map((r, k) => (
          <li key={r.repo} className="k-up" style={{ '--i': 4 + k }}>
            <span className="wos-name">{r.repo.split('/').pop()}</span>
            <span className="wos-count">{formatNumber(r.merged)}</span>
          </li>
        ))}
      </ul>
    </CardShell>
  );
}
