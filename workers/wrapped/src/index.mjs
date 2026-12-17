// Wrapped API: GET /v1/wrapped/:login -> the Wrapped JSON of a public GitHub user.
// Cached 24 h in KV (1 h for an unknown login); uncached requests are rate limited per IP.
import { buildWrapped } from '../../../scripts/wrapped/build-public.mjs';
import { isValidLogin } from '../../../scripts/wrapped/login.mjs';

const YEAR = 2026;
const DAY = 86400;
const HOUR = 3600;
const ORIGINS = new Set(['https://galleyhugo.com', 'http://localhost:3000']);
const ROUTE = /^\/v1\/wrapped\/([^/]+)\/?$/;

const MESSAGES = {
  bad_login: "Ce pseudo GitHub n'est pas valide.",
  not_found: "Ce pseudo GitHub n'existe pas.",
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

export function createHandler({ build = buildWrapped, fetchImpl } = {}) {
  return {
    async fetch(request, env) {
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
        const { status, body } = JSON.parse(cached);
        return status === 200 ? respond(200, body, origin, { 'Cache-Control': 'public, max-age=3600' }) : error(status, 'not_found', origin);
      }

      const { success } = await env.LIMITER.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' });
      if (!success) return error(429, 'rate_limited', origin);

      let data;
      try {
        data = await build(makeGraphql(env.GITHUB_TOKEN, fetchImpl ?? fetch), login, YEAR);
      } catch (e) {
        // the login is not logged: the Wrapped keeps no trace of who was looked up
        // (a valid login is only letters, digits and hyphens: safe in a RegExp)
        console.error(`wrapped: ${String(e.message).replace(new RegExp(login, 'gi'), ':pseudo')}`);
        return error(502, 'github_error', origin);
      }
      if (!data) {
        await env.CACHE.put(key, JSON.stringify({ status: 404 }), { expirationTtl: HOUR });
        return error(404, 'not_found', origin);
      }
      await env.CACHE.put(key, JSON.stringify({ status: 200, body: data }), { expirationTtl: DAY });
      return respond(200, data, origin, { 'Cache-Control': 'public, max-age=3600' });
    },
  };
}

export default createHandler();
