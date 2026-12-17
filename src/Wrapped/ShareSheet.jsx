import { useCallback, useEffect, useRef, useState } from 'react';
import { CARDS } from './cards';
import { cardFileName } from './cardIds';
import { dataUrlToFile, downloadDataUrl } from './exportPng';
import { networkLinks, shareText, shareTitle, shareUrl } from './share';
import CardPng from './CardPng';

const canShareFiles = (files) => typeof navigator.canShare === 'function' && navigator.canShare({ files });

/*
 * Share a Wrapped: the phone's own share menu, the link, LinkedIn / X / WhatsApp, and the image of
 * the card on screen (made in the browser; each send is its own tap, so iOS allows it).
 */
export default function ShareSheet({ data, card, onClose }) {
  const url = shareUrl(data);
  const text = shareText(data);
  const title = shareTitle(data);
  const imageCard = card ?? CARDS.find((c) => c.id === 'recap' && c.isAvailable(data)) ?? null;
  const [copied, setCopied] = useState(false);
  const [image, setImage] = useState({ status: 'idle' });
  const first = useRef(null);

  useEffect(() => { first.current?.focus(); }, []);
  // Escape closes, wherever the focus is (a button that just disappeared leaves it on the page)
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const nativeShare = async () => {
    try { await navigator.share({ title, text, url }); } catch { /* closed or refused */ }
  };

  const onReady = useCallback((dataUrl) => setImage({ status: 'ready', dataUrl }), []);
  const onError = useCallback(() => setImage({ status: 'error' }), []);
  const fileName = imageCard ? cardFileName(imageCard.id) : 'wrapped.png';
  const file = image.status === 'ready' ? dataUrlToFile(image.dataUrl, fileName) : null;

  const shareImage = async () => {
    try { await navigator.share({ files: [file], text: `${text} ${url}` }); } catch { /* closed or refused */ }
  };

  return (
    <div className="ws-share-backdrop" onClick={onClose}>
      <div
        className="ws-share"
        role="dialog"
        aria-modal="true"
        aria-label="Partager"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ws-share-head">
          <h2>Partager</h2>
          <button type="button" className="ws-share-close" onClick={onClose} aria-label="Fermer">×</button>
        </div>

        {typeof navigator.share === 'function' && (
          <button type="button" className="ws-button ws-share-main" ref={first} onClick={nativeShare}>
            Partager via…
          </button>
        )}

        <div className="ws-share-link">
          <input readOnly value={url} aria-label="Lien de ton Wrapped" onFocus={(e) => e.target.select()} />
          <button
            type="button"
            className="ws-share-copy"
            ref={typeof navigator.share === 'function' ? undefined : first}
            onClick={copy}
          >
            {copied ? 'Lien copié' : 'Copier le lien'}
          </button>
        </div>

        <ul className="ws-share-networks">
          {networkLinks(url, text).map((l) => (
            <li key={l.id}>
              <a className={`ws-share-net ws-share-net--${l.id}`} href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>
            </li>
          ))}
        </ul>

        {imageCard && (
          <div className="ws-share-image">
            {image.status === 'idle' && (
              <button type="button" className="ws-share-copy" onClick={() => setImage({ status: 'making' })}>
                Image de cette carte
              </button>
            )}
            {image.status === 'making' && <p className="ws-share-note">Préparation de l'image…</p>}
            {image.status === 'error' && <p className="ws-share-note">L'image n'a pas pu être créée.</p>}
            {image.status === 'ready' && (
              <>
                <img src={image.dataUrl} alt="" className="ws-share-preview" />
                <div className="ws-share-image-actions">
                  {canShareFiles([file]) && (
                    <button type="button" className="ws-button" onClick={shareImage}>Envoyer l'image</button>
                  )}
                  <button type="button" className="ws-share-copy" onClick={() => downloadDataUrl(image.dataUrl, fileName)}>
                    Télécharger
                  </button>
                </div>
              </>
            )}
            {image.status === 'making' && <CardPng card={imageCard} data={data} onReady={onReady} onError={onError} />}
          </div>
        )}
      </div>
    </div>
  );
}
