// @vitest-environment node
import { createHandler, makeGraphql } from './index.mjs';
import { isOrganization } from '../../../scripts/wrapped/build-public.mjs';

function fakeKv(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    store,
    puts: [],
    async get(k) { return store.get(k) ?? null; },
    async put(k, v, opts) { store.set(k, v); this.puts.push({ k, v, opts }); },
  };
}
const fakeLimiter = (success = true) => ({ keys: [], async limit({ key }) { this.keys.push(key); return { success }; } });

function setup({ build = async (_gh, login) => ({ user: { login }, year: 2026 }), org = async () => false, kv = fakeKv(), limiter = fakeLimiter() } = {}) {
  const calls = [];
  const handler = createHandler({ build: async (...args) => { calls.push(args[1]); return build(...args); }, isOrg: org });
  const env = { CACHE: kv, LIMITER: limiter, GITHUB_TOKEN: 't' };
  const get = (path, headers = {}) => handler.fetch(new Request(`https://api.example${path}`, { headers: { Origin: 'http://localhost:3000', 'CF-Connecting-IP': '1.2.3.4', ...headers } }), env, { waitUntil() {} });
  return { get, calls, kv, limiter };
}

describe('Worker', () => {
  test('returns the Wrapped JSON and caches it for 24 h', async () => {
    const { get, calls, kv } = setup();
    const res = await get('/v1/wrapped/Perber');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ user: { login: 'Perber' }, year: 2026 });
    expect(calls).toEqual(['Perber']);
    expect(kv.puts[0].k).toBe('2026:perber');
    expect(kv.puts[0].opts).toEqual({ expirationTtl: 86400 });
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:3000');
  });

  test('a cached login does not call GitHub nor count against the limit', async () => {
    const kv = fakeKv({ '2026:perber': JSON.stringify({ status: 200, body: { cached: true } }) });
    const limiter = fakeLimiter(false);
    const { get, calls } = setup({ kv, limiter });
    const res = await get('/v1/wrapped/PERBER');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ cached: true });
    expect(calls).toEqual([]);
    expect(limiter.keys).toEqual([]);
  });

  test('an invalid login never reaches GitHub', async () => {
    const { get, calls } = setup();
    for (const bad of ['a--b', '-x', 'x'.repeat(40), 'a%20b', '%E0%A4%A']) {
      const res = await get(`/v1/wrapped/${bad}`);
      expect(res.status).toBe(400);
    }
    // the URL parser turns %2E%2E into "..": another route, never a login
    expect((await get('/v1/wrapped/%2E%2E')).status).toBe(404);
    expect(calls).toEqual([]);
  });

  test('an unknown login is a 404, cached for 1 h', async () => {
    const { get, kv } = setup({ build: async () => null });
    const res = await get('/v1/wrapped/ghost');
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe('not_found');
    expect(kv.puts[0].opts).toEqual({ expirationTtl: 3600 });
  });

  test('an organisation is a 404 with its own message, cached for 1 h', async () => {
    const { get, kv } = setup({ build: async () => null, org: async () => true });
    const res = await get('/v1/wrapped/vercel');
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toBe('organization');
    expect(body.message).toMatch(/organisation/);
    expect(kv.puts[0].opts).toEqual({ expirationTtl: 3600 });
    // and from the cache
    const again = await get('/v1/wrapped/VERCEL');
    expect((await again.json()).error).toBe('organization');
  });

  test('past the limit, an uncached login gets a 429', async () => {
    const limiter = fakeLimiter(false);
    const { get, calls } = setup({ limiter });
    const res = await get('/v1/wrapped/perber');
    expect(res.status).toBe(429);
    expect(limiter.keys).toEqual(['1.2.3.4']);
    expect(calls).toEqual([]);
  });

  test('a GitHub failure logs no login', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { get } = setup({ build: async () => { throw new Error("GitHub GraphQL: [{\"message\":\"user Someone-Secret is blocked\"}]"); } });
    await get('/v1/wrapped/someone-secret');
    expect(spy).toHaveBeenCalled();
    expect(JSON.stringify(spy.mock.calls).toLowerCase()).not.toContain('someone-secret');
    spy.mockRestore();
  });

  test('a GitHub failure is a 502 and is not cached', async () => {
    const { get, kv } = setup({ build: async () => { throw new Error('boom'); } });
    const res = await get('/v1/wrapped/perber');
    expect(res.status).toBe(502);
    expect(kv.puts).toEqual([]);
  });

  test('only the portfolio origins get CORS', async () => {
    const { get } = setup();
    const res = await get('/v1/wrapped/perber', { Origin: 'https://evil.example' });
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
    const prod = await get('/v1/wrapped/perber', { Origin: 'https://galleyhugo.com' });
    expect(prod.headers.get('Access-Control-Allow-Origin')).toBe('https://galleyhugo.com');
  });

  test('other paths are a 404', async () => {
    const { get } = setup();
    expect((await get('/')).status).toBe(404);
    expect((await get('/v1/wrapped/a/b')).status).toBe(404);
  });
});

describe('isOrganization', () => {
  test('asks GitHub for an organisation with that login', async () => {
    expect(await isOrganization(async () => ({ organization: { login: 'vercel' } }), 'vercel')).toBe(true);
    expect(await isOrganization(async () => ({ organization: null }), 'ghost')).toBe(false);
  });
});

describe('makeGraphql', () => {
  const reply = (body, status = 200) => async () => new Response(JSON.stringify(body), { status });

  test('sends the token and returns data', async () => {
    let seen;
    const gh = makeGraphql('tok', async (url, init) => { seen = { url, init }; return reply({ data: { ok: 1 } })(); });
    expect(await gh('query { x }', { a: 1 })).toEqual({ ok: 1 });
    expect(seen.url).toBe('https://api.github.com/graphql');
    expect(seen.init.headers.Authorization).toBe('Bearer tok');
    expect(seen.init.headers['User-Agent']).toBeTruthy();
    expect(JSON.parse(seen.init.body)).toEqual({ query: 'query { x }', variables: { a: 1 } });
  });

  test('an unknown user comes back as user: null', async () => {
    const gh = makeGraphql('tok', reply({ data: { user: null }, errors: [{ type: 'NOT_FOUND' }] }));
    expect(await gh('q', {})).toEqual({ user: null });
  });

  test('other errors throw', async () => {
    await expect(makeGraphql('tok', reply({ errors: [{ type: 'RATE_LIMITED' }] }))('q', {})).rejects.toThrow();
    await expect(makeGraphql('tok', reply({}, 502))('q', {})).rejects.toThrow();
  });
});
