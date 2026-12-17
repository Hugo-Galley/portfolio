import { Link } from 'react-router-dom';
import { CARDS } from './cards';
import { levelsOf } from './cards/HeatmapCard';
import { nonEmpty, weekdayOf } from './format';
import { DATA } from './WrappedPage';
import YourTurn from './YourTurn';
import './Wrapped.css';

// GitHub's mark (simple-icons), the "made from your GitHub" signal of the home page.
function GithubMark({ size = 40 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="currentColor">
      <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2 0 1.9 1.2 1.9 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8 0 3.2.9.8 1.3 1.9 1.3 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1 .9 2.2v3.3c0 .3.1.7.8.6A12 12 0 0 0 12 .3" />
    </svg>
  );
}

// A real contribution year (Hugo's) lighting up behind the hero, one square per day.
function YearGrid({ calendar }) {
  const level = levelsOf(calendar);
  const offset = weekdayOf(calendar[0].date);
  return (
    <div className="wh-year" aria-hidden="true">
      {calendar.map((d, i) => {
        const k = i + offset;
        const col = Math.floor(k / 7);
        const row = k % 7;
        return (
          <span
            key={d.date}
            className={`wc-sq lv${level(d.count)}`}
            style={{ gridColumn: col + 1, gridRow: row + 1, '--c': col + row }}
          />
        );
      })}
    </div>
  );
}

const EXAMPLE_CARDS = ['totals', 'hours', 'recap'];

// /wrapped: the home of the Wrapped for everyone. A GitHub login, then /wrapped/<login>.
export default function WrappedHome({ example = DATA }) {
  const cards = example ? CARDS.filter((c) => EXAMPLE_CARDS.includes(c.id) && c.isAvailable(example)) : [];
  return (
    <div className="wrapped-home">
      {example && nonEmpty(example.calendar) && <YearGrid calendar={example.calendar} />}
      <nav className="wh-top">
        <Link to="/" className="ws-link">Portfolio</Link>
      </nav>

      <section className="wh-hero">
        <h1 className="wh-title" aria-label="Wrapped 2026">
          <span className="wh-kicker">
            <GithubMark size={36} />
            Wrapped
          </span>
          <span className="wh-num">
            <span>20</span>
            <span>26</span>
          </span>
        </h1>
        <p className="wh-lede">
          Ton année sur GitHub en cartes : contributions, série record, lignes écrites, langages,
          heures où tu codes. Rejouée comme une story, prête à partager.
        </p>
        <YourTurn variant="hero" title="Entre ton pseudo GitHub" />
        <p className="wh-fine">Données publiques de GitHub · aucune connexion · rien à installer</p>
        <p className="wh-fine">Les pseudos consultés sont comptés dans les statistiques de ce site, sans cookie.</p>
      </section>

      {cards.length > 0 && (
        <section className="wh-example" aria-label="Exemple">
          <div className="wh-fan">
            {cards.map((c, k) => (
              <div key={c.id} className={`wrapped-frame wrapped-frame--thumb wh-fan-card wh-fan-${k}`}>
                <c.Component data={example} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
