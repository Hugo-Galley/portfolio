import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CARDS } from './cards';
import Story from './Story';
import RecapGrid from './RecapGrid';
import ShareSheet from './ShareSheet';
import './Wrapped.css';

// Written by `npm run wrapped:collect`. Read through a glob so the site still builds
// (and says the numbers are missing) on a checkout without the file.
const files = import.meta.glob('../data/wrapped-2026.json', { eager: true, import: 'default' });
export const DATA = files['../data/wrapped-2026.json'] ?? null;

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
      renderGrid={(open, share) => <RecapGrid cards={cards} data={data} onOpen={open} onShare={share} />}
      renderShare={({ card, close }) => <ShareSheet data={data} card={card} onClose={close} />}
    />
  );
}
