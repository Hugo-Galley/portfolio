// @vitest-environment node
import { isValidLogin } from './login.mjs';
import { fetchYear, fetchCommits, weightedLanguages, historyQuery } from './github-core.mjs';

const repo = (owner, name, isPrivate = false) => ({
  name, owner: { login: owner }, url: `https://github.com/${owner}/${name}`, description: null, isPrivate,
});

const YEAR_DATA = {
  user: {
    id: 'U1', login: 'perber', name: 'Per', avatarUrl: 'a', createdAt: '2024-03-01T00:00:00Z',
    contributionsCollection: {
      totalCommitContributions: 12, totalPullRequestContributions: 2, totalIssueContributions: 1,
      restrictedContributionsCount: 7,
      contributionCalendar: {
        totalContributions: 15,
        weeks: [{ contributionDays: [
          { date: '2025-12-31', contributionCount: 9 },
          { date: '2026-01-01', contributionCount: 3 },
          { date: '2026-01-02', contributionCount: 0 },
        ] }],
      },
      commitContributionsByRepository: [
        { repository: repo('perber', 'leafwiki'), contributions: { totalCount: 10 } },
        { repository: repo('perber', 'secret', true), contributions: { totalCount: 2 } },
      ],
      pullRequestContributionsByRepository: [
        { repository: repo('perber', 'leafwiki'), contributions: { totalCount: 2 } },
      ],
      issueContributionsByRepository: [],
    },
  },
};

function fakeGraphql(handlers) {
  const calls = [];
  const fn = async (query, variables) => {
    calls.push({ query, variables });
    for (const [match, reply] of handlers) if (query.includes(match)) return typeof reply === 'function' ? reply(variables, query) : reply;
    throw new Error(`unexpected query ${query.slice(0, 60)}`);
  };
  fn.calls = calls;
  return fn;
}

const yearHandlers = (extra = []) => [
  ['contributionCalendar { totalContributions weeks', YEAR_DATA],
  ['y2024:', { user: { y2024: { contributionCalendar: { totalContributions: 4 } }, y2025: { contributionCalendar: { totalContributions: 40 } }, y2026: { contributionCalendar: { totalContributions: 15 } } } }],
  ['search(', { search: { pageInfo: { hasNextPage: false }, nodes: [
    { merged: true, repository: { nameWithOwner: 'other/x', owner: { login: 'other' }, url: 'u' } },
    { merged: false, repository: { nameWithOwner: 'perber/leafwiki', owner: { login: 'perber' }, url: 'u' } },
  ] } }],
  ...extra,
];

describe('isValidLogin', () => {
  test('accepts GitHub logins', () => {
    for (const l of ['perber', 'Hugo-Galley', 'a', 'a1-b2', 'x'.repeat(39)]) expect(isValidLogin(l)).toBe(true);
  });
  test('rejects anything else', () => {
    for (const l of ['', '-a', 'a-', 'a--b', '../x', 'a b', 'x'.repeat(40), 'é', null, undefined]) expect(isValidLogin(l)).toBe(false);
  });
});

describe('historyQuery', () => {
  test('asks every year in one query, with one alias per year', () => {
    const q = historyQuery(2024, 2026);
    expect(q).toContain('y2024: contributionsCollection(from: "2024-01-01T00:00:00Z", to: "2024-12-31T23:59:59Z")');
    expect(q).toContain('y2026:');
    expect(q).not.toContain('y2023:');
  });
});

describe('fetchYear', () => {
  test('builds the same shape as the collect script', async () => {
    const gh = fakeGraphql(yearHandlers());
    const y = await fetchYear(gh, 'perber', 2026, { fromYear: 2024 });
    expect(y.userId).toBe('U1');
    expect(y.user).toEqual({ login: 'perber', name: 'Per', since: 2024, avatarUrl: 'a' });
    expect(y.calendar).toEqual([{ date: '2026-01-01', count: 3 }, { date: '2026-01-02', count: 0 }]);
    expect(y.totals).toMatchObject({ contributions: 15, commits: 12, prs: 2, privateContributions: 7, activeDays: 1 });
    expect(y.history).toEqual([
      { year: 2024, contributions: 4 }, { year: 2025, contributions: 40 }, { year: 2026, contributions: 15 },
    ]);
    expect(y.openSource).toEqual([{ repo: 'other/x', prs: 1, merged: 1, url: 'u' }]);
    // one call per kind: year, history, PR search
    expect(gh.calls).toHaveLength(3);
  });

  test('publicOnly drops private repositories', async () => {
    const all = await fetchYear(fakeGraphql(yearHandlers()), 'perber', 2026, { fromYear: 2024 });
    const pub = await fetchYear(fakeGraphql(yearHandlers()), 'perber', 2026, { fromYear: 2024, publicOnly: true });
    expect(all.repos.map((r) => r.name)).toEqual(['leafwiki', 'secret']);
    expect(pub.repos.map((r) => r.name)).toEqual(['leafwiki']);
    expect(pub.totals.reposContributed).toBe(1);
  });

  test('returns null for an unknown login', async () => {
    const gh = fakeGraphql([['contributionCalendar { totalContributions weeks', { user: null }]]);
    expect(await fetchYear(gh, 'nobody-here', 2026, { fromYear: 2024 })).toBeNull();
  });

  test('stops the PR search after maxPrPages', async () => {
    const page = { search: { pageInfo: { hasNextPage: true, endCursor: 'c' }, nodes: [] } };
    const gh = fakeGraphql([...yearHandlers().filter(([m]) => m !== 'search('), ['search(', page]]);
    await fetchYear(gh, 'perber', 2026, { fromYear: 2024, maxPrPages: 3 });
    expect(gh.calls.filter((c) => c.query.includes('search(')).length).toBe(3);
  });
});

const commitNode = (oid, date, add, del, msg = 'feat: x', parents = 1) => ({
  oid, authoredDate: date, additions: add, deletions: del, messageHeadline: msg, parents: { totalCount: parents },
});
const history = (nodes, next) => ({
  defaultBranchRef: { target: { history: { pageInfo: { hasNextPage: Boolean(next), endCursor: next ?? null }, nodes } } },
});

describe('fetchCommits', () => {
  test('pages every repo in one aliased query per page, without merges', async () => {
    const gh = fakeGraphql([['history(', (v) => {
      if (!v.c0) {
        return {
          r0: { languages: { edges: [{ size: 300, node: { name: 'Go' } }, { size: 100, node: { name: 'CSS' } }] }, ...history([commitNode('a', '2026-01-01T10:00:00Z', 10, 2)], 'p2') },
          r1: { languages: { edges: [{ size: 1, node: { name: 'Shell' } }] }, ...history([commitNode('b', '2026-02-01T10:00:00Z', 5, 0), commitNode('m', '2026-02-02T10:00:00Z', 99, 99, 'Merge pull request', 2)]) },
        };
      }
      return { r0: history([commitNode('c', '2026-03-01T10:00:00Z', 1, 1)]) };
    }]]);
    const out = await fetchCommits(gh, { userId: 'U1', repos: [{ owner: 'perber', name: 'leafwiki' }, { owner: 'perber', name: 'tools' }], year: 2026, windows: 1 });
    expect(gh.calls).toHaveLength(2);
    expect(gh.calls[1].query).not.toContain('r1:');
    expect(gh.calls[0].variables).toMatchObject({ author: 'U1', since: '2026-01-01T00:00:00Z', until: '2027-01-01T00:00:00Z', o0: 'perber', n0: 'leafwiki' });
    expect(out.commits.map((c) => c.oid).sort()).toEqual(['a', 'b', 'c']);
    expect(out.commits.find((c) => c.oid === 'a')).toEqual({ oid: 'a', repo: 'perber/leafwiki', date: '2026-01-01T10:00:00Z', additions: 10, deletions: 2, message: 'feat: x' });
    expect(out.languages.get('perber/leafwiki')).toEqual([{ name: 'Go', size: 300 }, { name: 'CSS', size: 100 }]);
    expect(out.capped).toBe(false);
  });

  test('stops at maxPages and says the history was capped', async () => {
    const gh = fakeGraphql([['history(', { r0: { languages: { edges: [] }, ...history([commitNode(String(Math.random()), '2026-01-01T10:00:00Z', 1, 0)], 'more') } }]]);
    const out = await fetchCommits(gh, { userId: 'U1', repos: [{ owner: 'o', name: 'n' }], year: 2026, windows: 1, maxPagesPerWindow: 2 });
    expect(gh.calls).toHaveLength(2);
    expect(out.capped).toBe(true);
  });

  test('reads the 12 months in parallel, each with its own window', async () => {
    const gh = fakeGraphql([['history(', (v) => ({ r0: { languages: { edges: [] }, ...history([commitNode(`m${v.since}`, v.since.replace('00:00:00', '10:00:00'), 1, 0)]) } })]]);
    const out = await fetchCommits(gh, { userId: 'U1', repos: [{ owner: 'o', name: 'n' }], year: 2026 });
    const windows = gh.calls.map((c) => [c.variables.since, c.variables.until]).sort();
    expect(windows).toHaveLength(12);
    expect(windows[0]).toEqual(['2026-01-01T00:00:00Z', '2026-02-01T00:00:00Z']);
    expect(windows[11]).toEqual(['2026-12-01T00:00:00Z', '2027-01-01T00:00:00Z']);
    // languages are asked once, in January's first page
    expect(gh.calls.filter((c) => c.query.includes('languages(')).length).toBe(1);
    expect(out.commits).toHaveLength(12);
  });

  test('keeps only commits authored during the year', async () => {
    const gh = fakeGraphql([['history(', { r0: { languages: { edges: [] }, ...history([
      commitNode('old', '2025-12-30T16:00:00Z', 9, 9),
      commitNode('new', '2026-01-02T16:00:00Z', 1, 1),
    ]) } }]]);
    const out = await fetchCommits(gh, { userId: 'U1', repos: [{ owner: 'o', name: 'n' }], year: 2026, windows: 1 });
    expect(out.commits.map((c) => c.oid)).toEqual(['new']);
  });

  test('skips an empty repository', async () => {
    const gh = fakeGraphql([['history(', { r0: { languages: { edges: [] }, defaultBranchRef: null } }]]);
    const out = await fetchCommits(gh, { userId: 'U1', repos: [{ owner: 'o', name: 'n' }], year: 2026, windows: 1 });
    expect(out.commits).toEqual([]);
  });

  test('makes no call without repositories', async () => {
    const gh = fakeGraphql([]);
    const out = await fetchCommits(gh, { userId: 'U1', repos: [], year: 2026 });
    expect(gh.calls).toHaveLength(0);
    expect(out).toMatchObject({ commits: [], capped: false });
  });
});

describe('weightedLanguages', () => {
  test('spreads each repo\'s lines over its languages by size', () => {
    const out = weightedLanguages([
      { languages: [{ name: 'Go', size: 300 }, { name: 'CSS', size: 100 }], lines: 100 },
      { languages: [{ name: 'Shell', size: 5 }], lines: 25 },
    ]);
    expect(out).toEqual([
      { name: 'Go', lines: 75, share: 60 },
      { name: 'CSS', lines: 25, share: 20 },
      { name: 'Shell', lines: 25, share: 20 },
    ]);
  });

  test('ignores repos without lines or languages', () => {
    expect(weightedLanguages([{ languages: [], lines: 10 }, { languages: [{ name: 'Go', size: 1 }], lines: 0 }])).toEqual([]);
  });
});
