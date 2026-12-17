// GitHub GraphQL queries and their shaping, shared by the collect script (through `gh`)
// and the Worker (through fetch). `graphql(query, variables) -> Promise<data>` is the only I/O.

const range = (year) => ({ from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` });

const REPO_FIELDS = 'repository { name owner { login } url description isPrivate }';

const YEAR_QUERY = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    id login name avatarUrl createdAt
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      restrictedContributionsCount
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
      commitContributionsByRepository(maxRepositories: 100) { ${REPO_FIELDS} contributions { totalCount } }
      pullRequestContributionsByRepository(maxRepositories: 100) { ${REPO_FIELDS} contributions { totalCount } }
      issueContributionsByRepository(maxRepositories: 100) { ${REPO_FIELDS} contributions { totalCount } }
    }
  }
}`;

// Every year from `fromYear` to `toYear` in one request: one alias per year.
export function historyQuery(fromYear, toYear) {
  const years = [];
  for (let y = fromYear; y <= toYear; y += 1) {
    const { from, to } = range(y);
    years.push(`y${y}: contributionsCollection(from: "${from}", to: "${to}") { contributionCalendar { totalContributions } }`);
  }
  return `query($login: String!) {\n  user(login: $login) {\n    ${years.join('\n    ')}\n  }\n}`;
}

const PR_SEARCH = `query($q: String!, $after: String) {
  search(query: $q, type: ISSUE, first: 100, after: $after) {
    pageInfo { hasNextPage endCursor }
    nodes { ... on PullRequest { merged repository { nameWithOwner owner { login } url } } }
  }
}`;

// PRs opened by `login` on repos it does not own.
async function fetchOpenSource(graphql, login, year, maxPages) {
  const q = `author:${login} type:pr created:${year}-01-01..${year}-12-31 -user:${login}`;
  const byRepo = new Map();
  let after;
  let pages = 0;
  do {
    const { search } = await graphql(PR_SEARCH, after ? { q, after } : { q });
    pages += 1;
    for (const pr of search.nodes) {
      if (!pr.repository || pr.repository.owner.login.toLowerCase() === login.toLowerCase()) continue;
      const key = pr.repository.nameWithOwner;
      const entry = byRepo.get(key) ?? { repo: key, prs: 0, merged: 0, url: pr.repository.url };
      entry.prs += 1;
      if (pr.merged) entry.merged += 1;
      byRepo.set(key, entry);
    }
    after = search.pageInfo.hasNextPage && pages < maxPages ? search.pageInfo.endCursor : undefined;
  } while (after);
  return [...byRepo.values()].sort((a, b) => b.merged - a.merged || b.prs - a.prs || a.repo.localeCompare(b.repo));
}

/**
 * The year of `login` on GitHub, or null when the user does not exist.
 * publicOnly drops private repositories (the Worker); the collect script keeps them for Hugo.
 */
export async function fetchYear(graphql, login, year, { fromYear, publicOnly = false, maxPrPages = Infinity } = {}) {
  const { user } = await graphql(YEAR_QUERY, { login, ...range(year) });
  if (!user) return null;
  const cc = user.contributionsCollection;

  const calendar = cc.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .filter((d) => d.date.startsWith(String(year)))
    .map((d) => ({ date: d.date, count: d.contributionCount }));

  // commits, PRs (and issues, only for the repo count) per repository
  const repos = new Map();
  const add = (list, field) => {
    for (const { repository: r, contributions } of list) {
      if (!r || (publicOnly && r.isPrivate)) continue;
      const key = `${r.owner.login}/${r.name}`;
      const entry = repos.get(key) ?? {
        name: r.name, owner: r.owner.login, commits: 0, prs: 0, issues: 0,
        url: r.url, description: r.description ?? '', isPrivate: r.isPrivate,
      };
      entry[field] += contributions.totalCount;
      repos.set(key, entry);
    }
  };
  add(cc.commitContributionsByRepository, 'commits');
  add(cc.pullRequestContributionsByRepository, 'prs');
  add(cc.issueContributionsByRepository, 'issues');

  const since = Number(user.createdAt.slice(0, 4));
  const start = Math.min(year, Math.max(fromYear ?? since, since));
  // the past years and the PR search do not depend on each other
  const [past, openSource] = await Promise.all([
    graphql(historyQuery(start, year), { login }),
    fetchOpenSource(graphql, login, year, maxPrPages),
  ]);
  const history = [];
  for (let y = start; y <= year; y += 1) {
    history.push({ year: y, contributions: past.user[`y${y}`].contributionCalendar.totalContributions });
  }

  return {
    userId: user.id,
    user: { login: user.login, name: user.name, since, avatarUrl: user.avatarUrl },
    totals: {
      contributions: cc.contributionCalendar.totalContributions,
      commits: cc.totalCommitContributions,
      prs: cc.totalPullRequestContributions,
      issues: cc.totalIssueContributions,
      privateContributions: cc.restrictedContributionsCount,
      activeDays: calendar.filter((d) => d.count > 0).length,
      reposContributed: repos.size,
    },
    calendar,
    repos: [...repos.values()].sort((a, b) => b.commits - a.commits || b.prs - a.prs),
    openSource,
    history,
  };
}

const HISTORY_FIELDS = `pageInfo { hasNextPage endCursor }
          nodes { oid authoredDate additions deletions messageHeadline parents { totalCount } }`;

// One alias per repository still to read; languages only on the first page.
function commitsQuery(pending, firstPage) {
  const vars = ['$since: GitTimestamp!', '$until: GitTimestamp!', '$author: ID!'];
  const parts = pending.map(({ i }) => {
    vars.push(`$o${i}: String!`, `$n${i}: String!`, `$c${i}: String`);
    const langs = firstPage ? `languages(first: 20, orderBy: {field: SIZE, direction: DESC}) { edges { size node { name } } }` : '';
    return `r${i}: repository(owner: $o${i}, name: $n${i}) {
    ${langs}
    defaultBranchRef { target { ... on Commit {
      history(first: 100, after: $c${i}, since: $since, until: $until, author: {id: $author}) {
          ${HISTORY_FIELDS}
      }
    } } }
  }`;
  });
  return `query(${vars.join(', ')}) {\n  ${parts.join('\n  ')}\n}`;
}

const iso = (y, m) => new Date(Date.UTC(y, m, 1)).toISOString().replace('.000Z', 'Z');

// One window: every repo in one aliased request per page of 100, at most `maxPages` pages.
async function readWindow(graphql, { userId, repos, since, until, withLanguages, maxPages }) {
  const nodes = [];
  const languages = new Map();
  let pending = repos.map((r, i) => ({ ...r, i, cursor: null }));
  let page = 0;
  while (pending.length > 0 && page < maxPages) {
    const variables = { since, until, author: userId };
    for (const p of pending) Object.assign(variables, { [`o${p.i}`]: p.owner, [`n${p.i}`]: p.name, [`c${p.i}`]: p.cursor });
    const data = await graphql(commitsQuery(pending, withLanguages && page === 0), variables);
    const next = [];
    for (const p of pending) {
      const r = data[`r${p.i}`];
      if (!r) continue;
      const key = `${p.owner}/${p.name}`;
      if (withLanguages && page === 0) languages.set(key, (r.languages?.edges ?? []).map((e) => ({ name: e.node.name, size: e.size })));
      const h = r.defaultBranchRef?.target?.history;
      if (!h) continue;
      for (const n of h.nodes) nodes.push({ ...n, repo: key });
      if (h.pageInfo.hasNextPage) next.push({ ...p, cursor: h.pageInfo.endCursor });
    }
    pending = next;
    page += 1;
  }
  return { nodes, languages, capped: pending.length > 0 };
}

/**
 * The user's own commits authored in `year` on the default branch of each repo (merges left out).
 * The year is cut into `windows` periods read in parallel (GitHub filters history by commit date,
 * so each period is a short chain of pages); each period reads at most `maxPagesPerWindow` pages
 * of 100 commits per repo. `repo` and the languages map are keyed `owner/name`.
 */
export async function fetchCommits(graphql, { userId, repos, year, windows = 12, maxPagesPerWindow = 2 }) {
  if (repos.length === 0) return { commits: [], languages: new Map(), capped: false };
  const months = 12 / windows;
  const results = await Promise.all(Array.from({ length: windows }, (_, w) => readWindow(graphql, {
    userId, repos, withLanguages: w === 0, maxPages: maxPagesPerWindow,
    since: iso(year, w * months), until: iso(year, (w + 1) * months),
  })));
  const seen = new Set();
  const commits = [];
  for (const { nodes } of results) {
    for (const n of nodes) {
      if (n.parents.totalCount > 1 || seen.has(n.oid) || !n.authoredDate.startsWith(String(year))) continue;
      seen.add(n.oid);
      commits.push({ oid: n.oid, repo: n.repo, date: n.authoredDate, additions: n.additions, deletions: n.deletions, message: n.messageHeadline });
    }
  }
  return { commits, languages: results[0].languages, capped: results.some((r) => r.capped) };
}

// Each repo's lines spread over its languages by their size in bytes.
export function weightedLanguages(perRepo) {
  const byLang = new Map();
  for (const { languages, lines } of perRepo) {
    const total = languages.reduce((s, l) => s + l.size, 0);
    if (!total || !lines) continue;
    for (const l of languages) byLang.set(l.name, (byLang.get(l.name) ?? 0) + (lines * l.size) / total);
  }
  const rounded = [...byLang.entries()].map(([name, lines]) => ({ name, lines: Math.round(lines) })).filter((l) => l.lines > 0);
  const sum = rounded.reduce((s, l) => s + l.lines, 0);
  return rounded
    .map((l) => ({ ...l, share: Math.round((l.lines / sum) * 1000) / 10 }))
    .sort((a, b) => b.lines - a.lines || a.name.localeCompare(b.name));
}
