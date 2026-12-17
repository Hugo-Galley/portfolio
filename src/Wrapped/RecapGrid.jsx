import { useEffect, useRef, useState } from 'react';
import { cardFileName, CARDS_DIR, PDF_PATH } from './cardIds';
import { downloadPng } from './exportPng';
import { voice } from './format';
import YourTurn from './YourTurn';

// One card drawn at scale 1 out of sight, photographed, then removed.
function PngExporter({ card, data, onDone }) {
  const frame = useRef(null);
  useEffect(() => {
    let alive = true;
    // wait one frame so the card is laid out at 1080x1350
    const id = requestAnimationFrame(() => {
      downloadPng(frame.current, cardFileName(card.id))
        .catch((e) => console.error('export PNG', e))
        .finally(() => alive && onDone());
    });
    return () => { alive = false; cancelAnimationFrame(id); };
  }, [card, onDone]);
  return (
    <div className="wrapped-export wrapped-export--offscreen" aria-hidden="true">
      <div className="wrapped-frame" ref={frame}>
        <card.Component data={data} />
      </div>
    </div>
  );
}

/*
 * Every card after the story, with the downloads: Hugo's PNGs and PDF are files made by
 * scripts/wrapped/export-cards.mjs; a visitor's PNGs are made in the browser (browserExport).
 */
export default function RecapGrid({ cards, data, onOpen, browserExport = false }) {
  const [exporting, setExporting] = useState(null);
  const done = useRef(() => setExporting(null)).current;
  return (
    <div className="ws-grid">
      <div className="ws-grid-head">
        <h2>{`${voice(data, 'Mon', 'Ton')} ${data.year} en ${cards.length} cartes`}</h2>
        {!browserExport && <a className="ws-button" href={PDF_PATH} download>Télécharger le carrousel PDF</a>}
      </div>
      <div className="ws-grid-yourturn">
        <YourTurn title={browserExport ? 'Un autre pseudo ?' : 'Et toi ? Ton année en cartes'} />
      </div>
      <ul className="ws-grid-list">
        {cards.map((c) => (
          <li key={c.id}>
            <div className="wrapped-frame wrapped-frame--thumb">
              <c.Component data={data} />
              <button type="button" className="ws-thumb-open" onClick={() => onOpen(c.id)} aria-label={`Ouvrir la carte ${c.id} dans la story`} />
            </div>
            {browserExport ? (
              <button type="button" className="ws-download" disabled={exporting !== null} onClick={() => setExporting(c)}>
                {exporting === c ? 'Préparation…' : 'Télécharger en PNG'}
                <span className="sr-only">{`, carte ${c.id}`}</span>
              </button>
            ) : (
              <a className="ws-download" href={`${CARDS_DIR}/${cardFileName(c.id)}`} download>
                Télécharger en PNG
                <span className="sr-only">{`, carte ${c.id}`}</span>
              </a>
            )}
          </li>
        ))}
      </ul>
      {exporting && <PngExporter card={exporting} data={data} onDone={done} />}
    </div>
  );
}
