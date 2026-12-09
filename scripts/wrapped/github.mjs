// GitHub figures through the authenticated `gh` CLI (GraphQL).
import { execFileSync } from 'node:child_process';

export const LOGIN = 'Hugo-Galley';
const FIRST_YEAR = 2022;

function graphql(query, variables = {}) {
  const args = ['api', 'graphql', '-f', `query=${query}`];
  for (const [k, v] of Object.entries(variables)) args.push(typeof v === 'number' ? '-F' : '-f', `${k}=${v}`);
  const out = JSON.parse(execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
  if (out.errors) throw new Error(JSON.stringify(out.errors));
  return out.data;
}

const range = (year) => ({ from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` });

const REPO_FIELDS = 'repository { name owner { login } url description isPrivate }';

const YEAR_QUERY = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    login name avatarUrl createdAt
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

const HISTORY_QUERY = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) { contributionsCollection(from: $from, to: $to) { contributionCalendar { totalContributions } } }
}`;

const PR_SEARCH = `query($q: String!, $after: String) {
  search(query: $q, type: ISSUE, first: 100, after: $after) {
    pageInfo { hasNextPage endCursor }
    nodes { ... on PullRequest { merged repository { nameWithOwner owner { login } url } } }
  }
}`;

// PRs opened by Hugo on repos he does not own.
function fetchOpenSource(year) {
  const q = `author:${LOGIN} type:pr created:${year}-01-01..${year}-12-31 -user:${LOGIN}`;
  const byRepo = new Map();
  let after;
  do {
    const { search } = graphql(PR_SEARCH, after ? { q, after } : { q });
    for (const pr of search.nodes) {
      if (!pr.repository || pr.repository.owner.login === LOGIN) continue;
      const key = pr.repository.nameWithOwner;
      const entry = byRepo.get(key) ?? { repo: key, prs: 0, merged: 0, url: pr.repository.url };
      entry.prs += 1;
      if (pr.merged) entry.merged += 1;
      byRepo.set(key, entry);
    }
    after = search.pageInfo.hasNextPage ? search.pageInfo.endCursor : undefined;
  } while (after);
  return [...byRepo.values()].sort((a, b) => b.merged - a.merged || b.prs - a.prs || a.repo.localeCompare(b.repo));
}

export function fetchGithub(year) {
  const { user } = graphql(YEAR_QUERY, { login: LOGIN, ...range(year) });
  const cc = user.contributionsCollection;

  const calendar = cc.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .filter((d) => d.date.startsWith(String(year)))
    .map((d) => ({ date: d.date, count: d.contributionCount }));

  // commits, PRs (and issues, only for the repo count) per repository
  const repos = new Map();
  const add = (list, field) => {
    for (const { repository: r, contributions } of list) {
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

  const history = [];
  for (let y = FIRST_YEAR; y <= year; y += 1) {
    const data = graphql(HISTORY_QUERY, { login: LOGIN, ...range(y) });
    history.push({ year: y, contributions: data.user.contributionsCollection.contributionCalendar.totalContributions });
  }

  return {
    user: { login: user.login, name: user.name, since: Number(user.createdAt.slice(0, 4)), avatarUrl: user.avatarUrl },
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
    openSource: fetchOpenSource(year),
    history,
  };
}
