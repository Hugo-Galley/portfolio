import { fitSize, isVisitor } from '../format';

// Frame shared by every card: 1080x1350 design pixels (see --px in Wrapped.css).
// Kept quiet on purpose: the login at the top, the address at the bottom for LinkedIn.
export default function CardShell({ id, data, title, children }) {
  return (
    <article className={`wrapped-card wc--${id}`} data-card-id={id}>
      <span className="wc-shape" aria-hidden="true" />
      <header className="wc-head">
        <span>{`@${data.user?.login}`}</span>
        <span>{data.year}</span>
      </header>
      <div className="wc-body">
        {title && <h2 className="wc-title k-wipe">{title}</h2>}
        {children}
      </div>
      <footer className="wc-foot">{isVisitor(data) ? `galleyhugo.com/wrapped/${data.user.login}` : 'galleyhugo.com/wrapped'}</footer>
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
