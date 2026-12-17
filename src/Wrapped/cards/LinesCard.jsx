import CardShell, { Big } from './CardShell';
import { formatNumber, scopeNote } from '../format';
import { CountUp } from '../motion';

// A diff, GitHub colours. The note says where the lines were counted: Hugo's local clones,
// or a visitor's biggest public repos.
export default function LinesCard({ data }) {
  const { added, deleted } = data.lines;
  return (
    <CardShell id="lines" data={data}>
      <div className="diff diff--add">
        <Big text={`+${formatNumber(added)}`} max={250}>
          <CountUp value={added} prefix="+" />
        </Big>
        <p className="wc-label k-wipe" style={{ '--i': 2 }}>lignes écrites</p>
      </div>
      <div className="diff diff--del">
        <Big text={`−${formatNumber(deleted)}`} max={250} i={3}>
          <CountUp value={deleted} prefix="−" delay={600} />
        </Big>
        <p className="wc-label k-wipe" style={{ '--i': 4 }}>lignes supprimées</p>
      </div>
      <p className="wc-note k-up" style={{ '--i': 6 }}>{scopeNote(data) ?? 'dans mes repos locaux, sans fichiers générés'}</p>
    </CardShell>
  );
}
