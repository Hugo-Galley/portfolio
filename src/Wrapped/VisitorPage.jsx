import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CARDS } from './cards';
import { OWNER_LOGIN } from './cardIds';
import Story from './Story';
import RecapGrid from './RecapGrid';
import ShareSheet from './ShareSheet';
import YourTurn from './YourTurn';
import WrappedPage from './WrappedPage';
import { browserTimeZone, timeZones, withHours } from './timezone';
import { isValidLogin } from '../../scripts/wrapped/login.mjs';
import './Wrapped.css';

const API = import.meta.env.VITE_WRAPPED_API ?? '';
const FALLBACK_ERROR = "Impossible de joindre le serveur du Wrapped, réessaie dans un instant.";
const TIMEOUT_ERROR = 'GitHub met trop de temps à répondre, réessaie dans un instant.';
// a first build takes a few seconds (cached afterwards); past this, the page stops waiting
const TIMEOUT_MS = 30000;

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
export default function VisitorPage({ api = API, fetchImpl = defaultFetch, owner = <WrappedPage />, timeoutMs = TIMEOUT_MS }) {
  const { login } = useParams();
  const isOwner = login.toLowerCase() === OWNER_LOGIN.toLowerCase();
  const valid = isValidLogin(login);
  const [state, setState] = useState({ status: 'loading' });
  const [timeZone, setTimeZone] = useState(browserTimeZone);

  useEffect(() => {
    if (isOwner || !valid) return undefined;
    let alive = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    setState({ status: 'loading' });
    fetchImpl(`${api}/v1/wrapped/${encodeURIComponent(login)}`, { headers: { Accept: 'application/json' }, signal: controller.signal })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!alive) return;
        if (res.ok) setState({ status: 'ready', raw: body });
        else setState({ status: 'error', message: body.message || FALLBACK_ERROR });
      })
      .catch((e) => alive && setState({ status: 'error', message: e?.name === 'AbortError' ? TIMEOUT_ERROR : FALLBACK_ERROR }))
      .finally(() => clearTimeout(timer));
    return () => { alive = false; clearTimeout(timer); controller.abort(); };
  }, [api, fetchImpl, login, isOwner, valid, timeoutMs]);

  const data = useMemo(() => (state.raw ? withHours(state.raw, timeZone) : null), [state.raw, timeZone]);
  const cards = useMemo(() => (data ? CARDS.filter((c) => c.isAvailable(data)) : []), [data]);

  if (isOwner) return owner;
  if (!valid) return <Message login={login}><p>{`« ${login} » n'est pas un pseudo GitHub valide.`}</p></Message>;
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
      }}
      renderGrid={(open, share) => <RecapGrid cards={cards} data={data} onOpen={open} onShare={share} browserExport />}
      renderShare={({ card, close }) => <ShareSheet data={data} card={card} onClose={close} />}
    />
  );
}
