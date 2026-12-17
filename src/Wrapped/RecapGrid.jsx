import { useCallback, useState } from 'react';
import { cardFileName, CARDS_DIR, PDF_PATH } from './cardIds';
import { downloadDataUrl } from './exportPng';
import CardPng from './CardPng';
import { voice } from './format';
import YourTurn from './YourTurn';

/*
 * Every card after the story, with the downloads: Hugo's PNGs and PDF are files made by
 * scripts/wrapped/export-cards.mjs; a visitor's PNGs are made in the browser (browserExport).
 */
export default function RecapGrid({ cards, data, onOpen, onShare, browserExport = false }) {
  const [exporting, setExporting] = useState(null);
  const onReady = useCallback((url) => {
    setExporting((c) => { if (c) downloadDataUrl(url, cardFileName(c.id)); return null; });
  }, []);
  const onError = useCallback(() => setExporting(null), []);
  return (
    <div className="ws-grid">
      <div className="ws-grid-head">
        <h2>{`${voice(data, 'Mon', 'Ton')} ${data.year} en ${cards.length} cartes`}</h2>
        <div className="ws-grid-actions">
          {onShare && <button type="button" className="ws-button" onClick={onShare}>Partager mon Wrapped</button>}
          {!browserExport && <a className="ws-button ws-button--ghost" href={PDF_PATH} download>Carrousel PDF</a>}
        </div>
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
      {exporting && <CardPng card={exporting} data={data} onReady={onReady} onError={onError} />}
    </div>
  );
}
