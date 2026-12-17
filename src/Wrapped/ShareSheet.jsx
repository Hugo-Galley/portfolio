import { useCallback, useEffect, useRef, useState } from 'react';
import { CARDS } from './cards';
import { cardFileName } from './cardIds';
import { dataUrlToFile, downloadDataUrl } from './exportPng';
import { networkLinks, shareText, shareTitle, shareUrl } from './share';

// The networks' own logos (Simple Icons, CC0; LinkedIn's from v10, before it was removed there).
const LOGOS = {
  linkedin: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
  x: 'M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z',
  whatsapp: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z',
};

function NetworkLogo({ id }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
      <path d={LOGOS[id]} />
    </svg>
  );
}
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
              <a className={`ws-share-net ws-share-net--${l.id}`} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={l.logoOnly ? l.label : undefined}>
                <NetworkLogo id={l.id} />
                {!l.logoOnly && l.label}
              </a>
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
