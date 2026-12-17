import CardShell, { Big } from './CardShell';
import { isNumber, voice } from '../format';
import { CountUp } from '../motion';

export default function ProjectCard({ data }) {
  const p = data.projectOfYear;
  const total = data.totals?.commits;
  const share = isNumber(p.commits) && isNumber(total) && total > 0 ? Math.floor((p.commits / total) * 100) : null;
  const stats = [
    isNumber(p.commits) && { value: p.commits, label: 'commits' },
    isNumber(p.prs) && { value: p.prs, label: 'PR' },
    share !== null && { value: share, label: voice(data, 'de mes commits', 'de tes commits'), suffix: ' %' },
  ].filter(Boolean);
  return (
    <CardShell id="project" data={data} title="Projet de l'année">
      <Big text={p.name} max={260} className="wc-project-name" />
      <ul className="stat-row">
        {stats.map((s, k) => (
          <li key={s.label} className="k-up" style={{ '--i': 4 + k }}>
            <span className="wc-num">
              <CountUp value={s.value} delay={500 + k * 120} />
              {s.suffix}
            </span>
            <span className="wc-label">{s.label}</span>
          </li>
        ))}
      </ul>
    </CardShell>
  );
}
