import { fitSize } from '../format';

// Frame shared by every card: 1080x1350 design pixels (see --px in Wrapped.css).
// Kept quiet on purpose: the login at the top, the address at the bottom for LinkedIn.
// headNote goes before the year, e.g. the time zone a visitor's hours are read in.
export default function CardShell({ id, data, title, headNote, children }) {
  return (
    <article className={`wrapped-card wc--${id}`} data-card-id={id}>
      <span className="wc-shape" aria-hidden="true" />
      <header className="wc-head">
        <span>{`@${data.user?.login}`}</span>
        <span>{headNote ? `${headNote} · ${data.year}` : data.year}</span>
      </header>
      <div className="wc-body">
        {title && <h2 className="wc-title k-wipe">{title}</h2>}
        {children}
      </div>
      <footer className="wc-foot">galleyhugo.com/wrapped</footer>
    </article>
  );
}

// A number set as large as the card allows (Geist Black), sized from its final text.
export function Big({ text, children, width = 920, max = 340, className = '', i = 1 }) {
  return (
    <span className={`wc-big k-punch ${className}`} style={{ '--fs': fitSize(text, width, max), '--i': i }}>
      {children ?? text}
    </span>
  );
}
