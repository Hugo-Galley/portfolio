import { useEffect, useRef } from 'react';
import { cardToPng } from './exportPng';

// One card drawn at scale 1 out of sight, photographed, then handed over as a data: URL.
export default function CardPng({ card, data, onReady, onError }) {
  const frame = useRef(null);
  useEffect(() => {
    let alive = true;
    // wait one frame so the card is laid out at 1080x1350
    const id = requestAnimationFrame(() => {
      cardToPng(frame.current)
        .then((url) => alive && onReady(url))
        .catch((e) => { console.error('export PNG', e); if (alive) onError?.(e); });
    });
    return () => { alive = false; cancelAnimationFrame(id); };
  }, [card, data, onReady, onError]);
  return (
    <div className="wrapped-export wrapped-export--offscreen" aria-hidden="true">
      <div className="wrapped-frame" ref={frame}>
        <card.Component data={data} />
      </div>
    </div>
  );
}
