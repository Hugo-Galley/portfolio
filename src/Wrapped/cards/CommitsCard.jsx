import CardShell from './CardShell';
import { formatDay } from '../format';

// The funniest commit is the star when there is one; the most used words come below it.
export default function CommitsCard({ data }) {
  const funny = data.funniestCommit?.message ? data.funniestCommit : null;
  const words = data.commitWords.slice(0, funny ? 4 : 7);
  const max = words[0].count;

  if (!funny) {
    return (
      <CardShell id="commits" data={data} title="Mes commits parlent de">
        <ol className="words">
          {words.map((w, k) => (
            <li key={w.word} className="k-pop" style={{ '--i': 1 + k, '--fs': Math.round(64 + 96 * (w.count / max)) }}>
              {w.word}
              <span className="words-count">{w.count}</span>
            </li>
          ))}
        </ol>
      </CardShell>
    );
  }

  const size = Math.max(64, Math.min(118, Math.floor(1500 / Math.sqrt(funny.message.length * 3.2))));
  return (
    <CardShell id="commits" data={data} title="Mon meilleur commit">
      <blockquote className="funny k-slam" style={{ '--fs': size }}>
        <span className="funny-msg">{funny.message}</span>
        <span className="funny-meta">{`${funny.repo}${funny.date ? `, le ${formatDay(funny.date)}` : ''}`}</span>
      </blockquote>
      <div className="words-strip">
        <span className="wc-label k-wipe" style={{ '--i': 5 }}>Mes mots les plus commités</span>
        <ol>
          {words.map((w, k) => (
            <li key={w.word} className="k-pop" style={{ '--i': 6 + k }}>
              {w.word}
              <span className="words-count">{w.count}</span>
            </li>
          ))}
        </ol>
      </div>
    </CardShell>
  );
}
