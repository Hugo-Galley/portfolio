// The Wrapped JSON of any public GitHub user, from the GraphQL API only (used by the Worker).
// Same schema as collect.mjs, except: hours, weekdays and persona are left to the browser
// (it reads commitDates, in UTC, in the visitor's time zone), and funniestCommit is null.
import { fetchYear, fetchCommits, weightedLanguages } from './github-core.mjs';
import { longestStreak, bestDay } from './stats.mjs';

const TOP_REPOS = 5;
const MAX_PR_PAGES = 3;
// the history card shows at most 5 years (like Hugo's, 2022-2026): more bars would not fit
const HISTORY_YEARS = 5;

const shortName = (full) => full.split('/').pop();
const pick = (c) => (c ? { date: c.date, message: c.message, repo: shortName(c.repo) } : null);

export async function buildWrapped(graphql, login, year = 2026, { maxPagesPerWindow = 2 } = {}) {
  const gh = await fetchYear(graphql, login, year, { publicOnly: true, maxPrPages: MAX_PR_PAGES, fromYear: year - HISTORY_YEARS + 1 });
  if (!gh) return null;

  const top = gh.repos.filter((r) => r.commits > 0).slice(0, TOP_REPOS);
  const { commits, languages, capped } = await fetchCommits(graphql, {
    userId: gh.userId, repos: top.map((r) => ({ owner: r.owner, name: r.name })), year, maxPagesPerWindow,
  });
  commits.sort((a, b) => a.date.localeCompare(b.date));

  const linesOf = new Map();
  for (const c of commits) linesOf.set(c.repo, (linesOf.get(c.repo) ?? 0) + c.additions + c.deletions);
  const project = top[0];

  return {
    year,
    generatedAt: new Date().toISOString(),
    scope: 'public',
    user: gh.user,
    totals: gh.totals,
    calendar: gh.calendar,
    streak: longestStreak(gh.calendar),
    bestDay: bestDay(gh.calendar),
    lines: commits.length
      ? {
          added: commits.reduce((s, c) => s + c.additions, 0),
          deleted: commits.reduce((s, c) => s + c.deletions, 0),
          repos: top.map((r) => r.name),
          capped,
        }
      : null,
    languages: weightedLanguages(top.map((r) => {
      const key = `${r.owner}/${r.name}`;
      return { languages: languages.get(key) ?? [], lines: linesOf.get(key) ?? 0 };
    })),
    projectOfYear: project
      ? { name: project.name, commits: project.commits, prs: project.prs, url: project.url, description: project.description }
      : null,
    repos: gh.repos.map(({ name, owner, commits: n, prs }) => ({ name, owner, commits: n, prs })),
    openSource: gh.openSource,
    funniestCommit: null,
    history: gh.history,
    commitDates: commits.map((c) => c.date),
    firstCommit: pick(commits[0]),
    lastCommit: pick(commits[commits.length - 1]),
  };
}

// GitHub answers user: null for an organisation login too: tell it apart from an unknown one.
export async function isOrganization(graphql, login) {
  const data = await graphql('query($login: String!) { organization(login: $login) { login } }', { login });
  return Boolean(data?.organization);
}
