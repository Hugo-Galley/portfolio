import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CARDS } from './cards';
import { OWNER_LOGIN } from './cardIds';
import Story from './Story';
import RecapGrid from './RecapGrid';
import YourTurn from './YourTurn';
import WrappedPage from './WrappedPage';
import { browserTimeZone, timeZones, withHours } from './timezone';
import { trackEvent } from '../hooks/useUmami';
import './Wrapped.css';

const API = import.meta.env.VITE_WRAPPED_API ?? '';
const FALLBACK_ERROR = "Impossible de joindre le serveur du Wrapped, réessaie dans un instant.";

function TimeZonePicker({ value, onChange }) {
  const zones = useMemo(() => timeZones(value), [value]);
  return (
    <label className="ws-tz">
      <span aria-hidden="true">Fuseau</span>
      <select aria-label="Fuseau horaire" value={value} onChange={(e) => onChange(e.target.value)}>
        {zones.map((z) => <option key={z} value={z}>{z}</option>)}
      </select>
    </label>
  );
}

function Message({ login, children }) {
  return (
    <div className="wrapped-missing">
      <h1>{`Wrapped 2026 de @${login}`}</h1>
      {children}
      <YourTurn title="Essayer un autre pseudo" />
    </div>
  );
}

// The Wrapped of any public GitHub account: the same story and cards as /wrapped, from the Worker.
// a stable default: a new function on every render would restart the request in a loop
const defaultFetch = (...args) => globalThis.fetch(...args);

// /wrapped/Hugo-Galley is Hugo's full Wrapped (`owner`), from the numbers of his own machine.
export default function VisitorPage({ api = API, fetchImpl = defaultFetch, owner = <WrappedPage /> }) {
  const { login } = useParams();
  const isOwner = login.toLowerCase() === OWNER_LOGIN.toLowerCase();
  const [state, setState] = useState({ status: 'loading' });
  const [timeZone, setTimeZone] = useState(browserTimeZone);

  useEffect(() => {
    if (isOwner) return undefined;
    let alive = true;
    setState({ status: 'loading' });
    fetchImpl(`${api}/v1/wrapped/${encodeURIComponent(login)}`, { headers: { Accept: 'application/json' } })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!alive) return;
        // the site's own statistics (self-hosted Umami): which login, and what came back
        trackEvent('wrapped-view', { login: login.toLowerCase(), result: res.ok ? 'ok' : body.error || `http_${res.status}` });
        if (res.ok) setState({ status: 'ready', raw: body });
        else setState({ status: 'error', message: body.message || FALLBACK_ERROR });
      })
      .catch(() => alive && setState({ status: 'error', message: FALLBACK_ERROR }));
    return () => { alive = false; };
  }, [api, fetchImpl, login, isOwner]);

  const data = useMemo(() => (state.raw ? withHours(state.raw, timeZone) : null), [state.raw, timeZone]);
  const cards = useMemo(() => (data ? CARDS.filter((c) => c.isAvailable(data)) : []), [data]);

  if (isOwner) return owner;
  if (state.status === 'loading') {
    return (
      <div className="wrapped-missing wrapped-loading" aria-busy="true">
        <h1>{`Wrapped 2026 de @${login}`}</h1>
        <p>Je lis ton année sur GitHub : contributions, commits, langages… Ça prend quelques secondes.</p>
      </div>
    );
  }
  if (state.status === 'error') return <Message login={login}><p>{state.message}</p></Message>;
  if (!data.totals?.contributions) {
    return <Message login={login}><p>{`@${data.user?.login ?? login} n'a aucune contribution publique en 2026.`}</p></Message>;
  }

  return (
    <Story
      cards={cards}
      data={data}
      startId={null}
      extras={{
        hours: <TimeZonePicker value={timeZone} onChange={setTimeZone} />,
        recap: ({ toGrid }) => <button type="button" className="ws-link ws-cta" onClick={toGrid}>Et toi ?</button>,
      }}
      renderGrid={(open) => <RecapGrid cards={cards} data={data} onOpen={open} browserExport />}
    />
  );
}
