import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CARDS } from './cards';
import { cardFileName, CARDS_DIR, PDF_PATH } from './cardIds';
import Story from './Story';
import { voice } from './format';
import './Wrapped.css';

// Written by `npm run wrapped:collect`. Read through a glob so the site still builds
// (and says the numbers are missing) on a checkout without the file.
const files = import.meta.glob('../data/wrapped-2026.json', { eager: true, import: 'default' });
const DATA = files['../data/wrapped-2026.json'] ?? null;

function RecapGrid({ cards, data, onOpen }) {
  return (
    <div className="ws-grid">
      <div className="ws-grid-head">
        <h2>{`${voice(data, 'Mon', 'Ton')} ${data.year} en ${cards.length} cartes`}</h2>
        <a className="ws-button" href={PDF_PATH} download>Télécharger le carrousel PDF</a>
      </div>
      <ul className="ws-grid-list">
        {cards.map((c) => (
          <li key={c.id}>
            <div className="wrapped-frame wrapped-frame--thumb">
              <c.Component data={data} />
              <button type="button" className="ws-thumb-open" onClick={() => onOpen(c.id)} aria-label={`Ouvrir la carte ${c.id} dans la story`} />
            </div>
            <a className="ws-download" href={`${CARDS_DIR}/${cardFileName(c.id)}`} download>
              Télécharger en PNG
              <span className="sr-only">{`, carte ${c.id}`}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

// The export modes are for scripts/wrapped/export-cards.mjs: one card alone at scale 1
// (?export=1&card=<id>), or every card stacked one per printed page (?export=all).
function ExportView({ cards, data, mode, id }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    document.documentElement.classList.add('wrapped-export-mode');
    let alive = true;
    (document.fonts?.ready ?? Promise.resolve()).then(() => alive && setReady(true));
    return () => {
      alive = false;
      document.documentElement.classList.remove('wrapped-export-mode');
    };
  }, []);
  const shown = mode === 'all' ? cards : cards.filter((c) => c.id === id);
  if (shown.length === 0) return <p className="wrapped-missing">{`Aucune carte disponible pour « ${id} ».`}</p>;
  return (
    <div className={`wrapped-export${mode === 'all' ? ' wrapped-export--all' : ''}`} data-ready={ready ? 'true' : undefined}>
      {shown.map((c) => (
        <div className="wrapped-frame" key={c.id}>
          <c.Component data={data} />
        </div>
      ))}
    </div>
  );
}

export default function WrappedPage({ data = DATA }) {
  const [params] = useSearchParams();
  // the query is read only after hydration: the pre-rendered HTML is the story's first card
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  const cards = useMemo(() => (data ? CARDS.filter((c) => c.isAvailable(data)) : []), [data]);

  if (!data || cards.length === 0) {
    return (
      <div className="wrapped-missing">
        <h1>Wrapped 2026</h1>
        <p>Les chiffres de 2026 ne sont pas encore générés. Lance <code>npm run wrapped:collect</code>.</p>
      </div>
    );
  }

  const exportMode = mounted ? params.get('export') : null;
  if (exportMode === '1' || exportMode === 'all') {
    return <ExportView cards={cards} data={data} mode={exportMode} id={params.get('card')} />;
  }

  return (
    <Story
      cards={cards}
      data={data}
      startId={mounted ? params.get('card') : null}
      renderGrid={(open) => <RecapGrid cards={cards} data={data} onOpen={open} />}
    />
  );
}
