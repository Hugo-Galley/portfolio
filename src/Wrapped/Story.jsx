import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MotionContext } from './motion';

const SWIPE = 40; // px of horizontal travel before a touch counts as a swipe
const HOLD = 250; // ms: a longer press pauses the story instead of moving on
const DURATION = { intro: 5, recap: 10 }; // seconds on screen, 7 by default

/*
 * Full-screen story: one card at a time, then the grid of every card (index === cards.length).
 * It plays by itself (the progress bar is the timer). Tap right or left to move, hold to pause,
 * swipe, or use the arrow keys; Space pauses.
 */
export default function Story({ cards, data, startId, renderGrid }) {
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState('next');
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const press = useRef(null);
  const last = cards.length; // the grid

  // ?card=<id> is read after hydration (the pre-rendered page always starts on the first card)
  useEffect(() => {
    if (!startId) return;
    const i = cards.findIndex((c) => c.id === startId);
    if (i >= 0) setIndex(i);
  }, [startId, cards]);

  const go = useCallback((delta) => {
    setDir(delta < 0 ? 'prev' : 'next');
    setIndex((i) => Math.min(last, Math.max(0, i + delta)));
  }, [last]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === ' ' && e.target === document.body) { e.preventDefault(); setPaused((p) => !p); }
      else if (e.key === 'Home') setIndex(0);
      else if (e.key === 'End') setIndex(last);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, last]);

  // press and hold: the card sinks a little and the story stops until it is released
  const onPointerDown = (e) => {
    press.current = { t: Date.now(), x: e.clientX };
    setHeld(true);
  };
  const release = () => setHeld(false);
  // a tap moves; a hold or a swipe does not (the swipe moves by itself, below)
  const onTap = (delta) => (e) => {
    const p = press.current;
    press.current = null;
    // detail 0: Enter or Space on the focused button, always a move
    if (e.detail !== 0 && (!p || Date.now() - p.t > HOLD || Math.abs(e.clientX - p.x) > SWIPE)) return;
    go(delta);
  };
  const onPointerUp = (e) => {
    release();
    const p = press.current;
    if (p && e.pointerType === 'touch' && Math.abs(e.clientX - p.x) > SWIPE) {
      press.current = null;
      go(e.clientX < p.x ? 1 : -1);
    }
  };

  const current = cards[index];
  const name = data.user?.name || data.user?.login;
  const stopped = paused || held;

  return (
    <section
      className={`wrapped-story${stopped ? ' is-paused' : ''}`}
      data-step={current ? current.id : 'grid'}
      style={{ '--dur': `${DURATION[current?.id] || 7}s` }}
    >
      <h1 className="sr-only">{`GitHub Wrapped ${data.year} de ${name}`}</h1>

      <div className="ws-progress" aria-hidden="true">
        {cards.map((c, i) => (
          <span
            key={c.id}
            className={i < index ? 'is-done' : i === index ? 'is-now' : ''}
            onAnimationEnd={i === index ? () => go(1) : undefined}
          />
        ))}
      </div>

      <nav className="ws-top" aria-label="Story">
        <Link to="/" className="ws-link">Portfolio</Link>
        <span className="sr-only" aria-live="polite">
          {current ? `Carte ${index + 1} sur ${cards.length}` : 'Toutes les cartes'}
        </span>
        <span className="ws-top-right">
          {current && (
            <button type="button" className="ws-link" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
              {paused ? 'Lecture' : 'Pause'}
            </button>
          )}
          {current ? (
            <button type="button" className="ws-link" onClick={() => setIndex(last)}>Toutes les cartes</button>
          ) : (
            <button type="button" className="ws-link" onClick={() => { setDir('next'); setIndex(0); }}>Revoir</button>
          )}
        </span>
      </nav>

      {current ? (
        <div
          className={`ws-stage${held ? ' is-held' : ''}`}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={release}
          onPointerLeave={release}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div className="wrapped-frame is-playing" data-dir={dir} key={current.id}>
            <MotionContext.Provider value>
              <current.Component data={data} />
            </MotionContext.Provider>
            <button type="button" className="ws-tap ws-tap--prev" aria-label="Carte précédente" onClick={onTap(-1)} disabled={index === 0} />
            <button type="button" className="ws-tap ws-tap--next" aria-label={index === last - 1 ? 'Voir toutes les cartes' : 'Carte suivante'} onClick={onTap(1)} />
          </div>
        </div>
      ) : (
        renderGrid((id) => { setDir('next'); setIndex(cards.findIndex((c) => c.id === id)); })
      )}
    </section>
  );
}
