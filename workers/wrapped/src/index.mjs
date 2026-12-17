// Wrapped API: GET /v1/wrapped/:login -> the Wrapped JSON of a public GitHub user.
// Cached 24 h in KV (1 h for an unknown login); uncached requests are rate limited per IP.
import { buildWrapped, isOrganization } from '../../../scripts/wrapped/build-public.mjs';
import { isValidLogin } from '../../../scripts/wrapped/login.mjs';
import { personalizePage } from './page.mjs';

const YEAR = 2026;
const DAY = 86400;
const HOUR = 3600;
const ORIGINS = new Set(['https://galleyhugo.com', 'http://localhost:3000']);
const ROUTE = /^\/v1\/wrapped\/([^/]+)\/?$/;
const SITE_HOSTS = new Set(['galleyhugo.com', 'www.galleyhugo.com']);
const PAGE = /^\/wrapped\/([^/]+)\/?$/;
const OWNER = 'hugo-galley';

const MESSAGES = {
  bad_login: "Ce pseudo GitHub n'est pas valide.",
  not_found: "Ce pseudo GitHub n'existe pas.",
  organization: "C'est le compte d'une organisation : le Wrapped se fait avec un compte personnel.",
  rate_limited: 'Trop de demandes, réessaie dans une minute.',
  github_error: "GitHub ne répond pas pour l'instant, réessaie plus tard.",
};

export function makeGraphql(token, fetchImpl = fetch) {
  return async (query, variables) => {
    const res = await fetchImpl('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'wrapped-worker',
      },
      body: JSON.stringify({ query, variables }),
    });
    if (!res.ok) throw new Error(`GitHub GraphQL HTTP ${res.status}`);
    const out = await res.json();
    // an unknown login: GitHub answers user: null with a NOT_FOUND error
    if (out.errors?.length && !out.errors.every((e) => e.type === 'NOT_FOUND')) {
      throw new Error(`GitHub GraphQL: ${JSON.stringify(out.errors).slice(0, 300)}`);
    }
    if (!out.data) throw new Error('GitHub GraphQL: no data');
    return out.data;
  };
}

function respond(status, body, origin, extra = {}) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', Vary: 'Origin', ...extra };
  if (ORIGINS.has(origin)) headers['Access-Control-Allow-Origin'] = origin;
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers });
}
const error = (status, code, origin) => respond(status, { error: code, message: MESSAGES[code] }, origin);

// galleyhugo.com/wrapped/* (see page.mjs): a visitor's page with its own preview; everything
// else under /wrapped goes to GitHub Pages as before. Never calls GitHub, never logs the login.
async function sitePage(request, env, originFetch) {
  const match = PAGE.exec(new URL(request.url).pathname);
  let login = '';
  try { login = match ? decodeURIComponent(match[1]) : ''; } catch { login = ''; }
  if (request.method !== 'GET' || !isValidLogin(login) || login.toLowerCase() === OWNER) return originFetch(request);

  // the query changes every minute: GitHub Pages caches /wrapped/ for 10 min, and right after a
  // deploy that copy names a script that no longer exists (the app would never start)
  const home = await originFetch(`https://galleyhugo.com/wrapped/?v=${Math.floor(Date.now() / 60000)}`);
  if (!home.ok) return originFetch(request);
  const cached = await env.CACHE.get(`${YEAR}:${login.toLowerCase()}`);
  let data = null;
  try { const c = cached && JSON.parse(cached); if (c?.status === 200) data = c.body; } catch { data = null; }
  // keep the site's own headers (security headers included), with a short cache
  const headers = new Headers(home.headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'public, max-age=300');
  headers.delete('Content-Length');
  headers.delete('ETag');
  headers.delete('Last-Modified');
  return new Response(personalizePage(await home.text(), login, data), { status: 200, headers });
}

export function createHandler({ build = buildWrapped, isOrg = isOrganization, fetchImpl, originFetch = (r) => fetch(r) } = {}) {
  return {
    async fetch(request, env) {
      if (SITE_HOSTS.has(new URL(request.url).hostname)) return sitePage(request, env, originFetch);
      const origin = request.headers.get('Origin');
      if (request.method === 'OPTIONS') return respond(204, '', origin, { 'Access-Control-Allow-Methods': 'GET' });
      const match = ROUTE.exec(new URL(request.url).pathname);
      if (request.method !== 'GET' || !match) return respond(404, { error: 'no_route' }, origin);

      let login;
      try { login = decodeURIComponent(match[1]); } catch { login = ''; }
      if (!isValidLogin(login)) return error(400, 'bad_login', origin);

      const key = `${YEAR}:${login.toLowerCase()}`;
      const cached = await env.CACHE.get(key);
      if (cached) {
        const { status, body, code } = JSON.parse(cached);
        return status === 200 ? respond(200, body, origin, { 'Cache-Control': 'public, max-age=3600' }) : error(status, code ?? 'not_found', origin);
      }

      const { success } = await env.LIMITER.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' });
      if (!success) return error(429, 'rate_limited', origin);

      let data;
      let code = 'not_found';
      try {
        const graphql = makeGraphql(env.GITHUB_TOKEN, fetchImpl ?? fetch);
        data = await build(graphql, login, YEAR);
        if (!data && (await isOrg(graphql, login))) code = 'organization';
      } catch (e) {
        // the login is not logged: the Wrapped keeps no trace of who was looked up
        // (a valid login is only letters, digits and hyphens: safe in a RegExp)
        console.error(`wrapped: ${String(e.message).replace(new RegExp(login, 'gi'), ':pseudo')}`);
        return error(502, 'github_error', origin);
      }
      if (!data) {
        await env.CACHE.put(key, JSON.stringify({ status: 404, code }), { expirationTtl: HOUR });
        return error(404, code, origin);
      }
      await env.CACHE.put(key, JSON.stringify({ status: 200, body: data }), { expirationTtl: DAY });
      return respond(200, data, origin, { 'Cache-Control': 'public, max-age=3600' });
    },
  };
}

export default createHandler();
