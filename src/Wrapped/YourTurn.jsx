import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isValidLogin } from '../../scripts/wrapped/login.mjs';

// "Et toi ?": a GitHub login, then the same Wrapped for that account (/wrapped/<login>).
export default function YourTurn({ title = 'Et toi ?', variant = '' }) {
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  const [error, setError] = useState('');

  const submit = (e) => {
    e.preventDefault();
    const login = value.trim().replace(/^@/, '');
    if (!isValidLogin(login)) {
      setError(`« ${login || ' '} » n'est pas un pseudo GitHub.`);
      return;
    }
    // the session recorder (public/umami-loader.js) films the page with its address: it is
    // never started on /wrapped/<login>, so if it already runs, a real page load stops it
    if (window.__umamiRecorder) window.location.assign(`/wrapped/${login}`);
    else navigate(`/wrapped/${login}`);
  };

  return (
    <form className={`ws-yourturn${variant ? ` ws-yourturn--${variant}` : ''}`} onSubmit={submit} noValidate>
      <label htmlFor="ws-login" className="ws-yourturn-title">{title}</label>
      <div className="ws-yourturn-row">
        <span className="ws-yourturn-field">
          {variant === 'hero' && <span className="ws-yourturn-prefix" aria-hidden="true">github.com/</span>}
          <input
          id="ws-login"
          aria-label="Ton pseudo GitHub"
          placeholder={variant === "hero" ? "ton-pseudo" : "ton pseudo GitHub"}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck="false"
          value={value}
          onChange={(e) => { setValue(e.target.value); setError(''); }}
          />
        </span>
        <button type="submit" className="ws-button">Voir mon Wrapped</button>
      </div>
      {error && <p role="alert" className="ws-yourturn-error">{error}</p>}
    </form>
  );
}
