// @vitest-environment node
import { buildWrapped } from './build-public.mjs';

const repo = (owner, name, isPrivate = false) => ({
  name, owner: { login: owner }, url: `https://github.com/${owner}/${name}`, description: `${name} desc`, isPrivate,
});
const byRepo = (list) => list.map(([r, n]) => ({ repository: r, contributions: { totalCount: n } }));
const node = (oid, date, add, del, msg) => ({
  oid, authoredDate: date, additions: add, deletions: del, messageHeadline: msg, parents: { totalCount: 1 },
});

function fakeGithub({ createdAt = '2025-05-01T00:00:00Z', user = true, commitRepos = [[repo('perber', 'leafwiki'), 10], [repo('perber', 'tools'), 3], [repo('perber', 'hidden', true), 50]], more = false } = {}) {
  const calls = [];
  const graphql = async (query, v) => {
    calls.push(query);
    if (query.includes('contributionCalendar { totalContributions weeks')) {
      if (!user) return { user: null };
      return { user: {
        id: 'U1', login: 'perber', name: null, avatarUrl: 'a', createdAt,
        contributionsCollection: {
          totalCommitContributions: 13, totalPullRequestContributions: 0, totalIssueContributions: 0, restrictedContributionsCount: 4,
          contributionCalendar: { totalContributions: 17, weeks: [{ contributionDays: [
            { date: '2026-01-01', contributionCount: 2 }, { date: '2026-01-02', contributionCount: 5 }, { date: '2026-01-03', contributionCount: 0 },
          ] }] },
          commitContributionsByRepository: byRepo(commitRepos),
          pullRequestContributionsByRepository: [], issueContributionsByRepository: [],
        },
      } };
    }
    if (query.includes('y2026:')) {
      const totals = { 2025: 3, 2026: 17 };
      const years = [...query.matchAll(/y(\d{4}):/g)].map((m) => Number(m[1]));
      return { user: Object.fromEntries(years.map((y) => [`y${y}`, { contributionCalendar: { totalContributions: totals[y] ?? 1 } }])) };
    }
    if (query.includes('search(')) return { search: { pageInfo: { hasNextPage: false }, nodes: [] } };
    if (query.includes('history(')) {
      // like GitHub: a window only holds the commits of its own period
      const inWindow = (n) => n.authoredDate >= v.since && n.authoredDate < v.until;
      const page = (nodes) => ({ defaultBranchRef: { target: { history: { pageInfo: { hasNextPage: more, endCursor: more ? 'x' : null }, nodes: nodes.filter(inWindow) } } } });
      return {
        r0: { languages: { edges: [{ size: 3, node: { name: 'Go' } }, { size: 1, node: { name: 'CSS' } }] }, ...page([
          node('a', '2026-03-01T22:30:00Z', 30, 10, 'feat: snapshot'),
          node('b', '2026-01-05T08:00:00Z', 10, 0, 'init'),
        ]) },
        r1: { languages: { edges: [{ size: 1, node: { name: 'Shell' } }] }, ...page([node('c', '2026-06-01T12:00:00Z', 5, 5, 'fix: tools')]) },
      };
    }
    throw new Error(`unexpected ${query.slice(0, 40)}`);
  };
  graphql.calls = calls;
  return graphql;
}

describe('buildWrapped', () => {
  test('returns null for an unknown login', async () => {
    expect(await buildWrapped(fakeGithub({ user: false }), 'ghost')).toBeNull();
  });

  test('builds the Wrapped JSON from public data only', async () => {
    const d = await buildWrapped(fakeGithub(), 'perber', 2026);
    expect(d.year).toBe(2026);
    expect(d.scope).toBe('public');
    expect(d.user).toEqual({ login: 'perber', name: null, since: 2025, avatarUrl: 'a' });
    expect(d.repos.map((r) => r.name)).toEqual(['leafwiki', 'tools']);
    expect(d.projectOfYear).toEqual({ name: 'leafwiki', commits: 10, prs: 0, url: 'https://github.com/perber/leafwiki', description: 'leafwiki desc' });
    expect(d.streak).toEqual({ length: 2, start: '2026-01-01', end: '2026-01-02' });
    expect(d.bestDay).toEqual({ date: '2026-01-02', count: 5 });
    expect(d.history).toEqual([{ year: 2025, contributions: 3 }, { year: 2026, contributions: 17 }]);
    expect(d.lines).toEqual({ added: 45, deleted: 15, repos: ['leafwiki', 'tools'], capped: false });
    expect(d.languages).toEqual([
      { name: 'Go', lines: 38, share: 62.3 },
      { name: 'CSS', lines: 13, share: 21.3 },
      { name: 'Shell', lines: 10, share: 16.4 },
    ]);
    expect(d.commitDates).toEqual(['2026-01-05T08:00:00Z', '2026-03-01T22:30:00Z', '2026-06-01T12:00:00Z']);
    expect(d.firstCommit).toEqual({ date: '2026-01-05T08:00:00Z', message: 'init', repo: 'leafwiki' });
    expect(d.lastCommit).toEqual({ date: '2026-06-01T12:00:00Z', message: 'fix: tools', repo: 'tools' });
    expect(d.funniestCommit).toBeNull();
    expect(d).not.toHaveProperty('hours');
    expect(d).not.toHaveProperty('persona');
  });

  test('an old account only shows its last 5 years', async () => {
    const gh = fakeGithub({ createdAt: '2013-12-06T20:42:08Z' });
    await buildWrapped(gh, 'perber', 2026);
    const q = gh.calls.find((c) => c.includes('y2026:'));
    expect(q).toContain('y2022:');
    expect(q).not.toContain('y2021:');
  });

  test('says when a repository history was capped', async () => {
    const d = await buildWrapped(fakeGithub({ more: true }), 'perber', 2026, { maxPagesPerWindow: 2 });
    expect(d.lines.capped).toBe(true);
  });

  test('a user without public commits gets no lines and no languages', async () => {
    const d = await buildWrapped(fakeGithub({ commitRepos: [] }), 'perber', 2026);
    expect(d.lines).toBeNull();
    expect(d.languages).toEqual([]);
    expect(d.commitDates).toEqual([]);
    expect(d.projectOfYear).toBeNull();
  });

  test('reads the commits of at most 5 repositories', async () => {
    const many = Array.from({ length: 8 }, (_, i) => [repo('perber', `r${i}`), 20 - i]);
    const gh = fakeGithub({ commitRepos: many });
    const d = await buildWrapped(gh, 'perber', 2026);
    const q = gh.calls.find((c) => c.includes('history('));
    expect(q).toContain('r4: repository');
    expect(q).not.toContain('r5: repository');
    expect(d.repos).toHaveLength(8);
  });
});
