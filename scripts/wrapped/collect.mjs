// Collects the GitHub Wrapped figures and writes src/data/wrapped-2026.json.
// Every number comes from the GitHub API or from `git log` of the clones in ~/DEV.
// Run: npm run wrapped:collect
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchGithub } from './github.mjs';
import { listRepos, readCommits } from './git.mjs';
import {
  longestStreak, bestDay, dedupeBySha, sumLines, languageShares,
  hourHistogram, weekdayHistogram, persona, topWords,
} from './stats.mjs';

const YEAR = 2026;
const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, '..', '..', 'src', 'data', `wrapped-${YEAR}.json`);
const DEV = process.env.WRAPPED_DEV_DIR ?? join(homedir(), 'DEV');

const overrides = JSON.parse(readFileSync(join(here, 'overrides.json'), 'utf8'));

const pick = (c) => (c ? { date: c.date, message: c.message, repo: c.repo } : null);
const time = (c) => new Date(c.date).getTime();

// The 15 shortest or most exclamatory messages, for Hugo to pick the funniest.
function funnyCandidates(commits) {
  const seen = new Set();
  const unique = commits.filter((c) => {
    const key = c.message.trim().toLowerCase();
    if (!key || seen.has(key) || /^(merge|revert)\b/i.test(key)) return false;
    seen.add(key);
    return true;
  });
  const bangs = (c) => (c.message.match(/!|\?(?=\s|$)/g) ?? []).length;
  const loud = unique.filter((c) => bangs(c) > 0).sort((a, b) => bangs(b) - bangs(a) || a.message.length - b.message.length).slice(0, 7);
  const short = unique.filter((c) => !loud.includes(c)).sort((a, b) => a.message.length - b.message.length);
  return [...loud, ...short].slice(0, 15);
}

async function main() {
  console.log('GitHub…');
  const gh = await fetchGithub(YEAR);

  console.log(`git log dans ${DEV}…`);
  const all = [];
  for (const repo of listRepos(DEV)) {
    const commits = readCommits(repo.path, repo.name, YEAR);
    console.log(`  ${repo.name}: ${commits.length} commits`);
    all.push(...commits);
  }
  const commits = dedupeBySha(all).sort((a, b) => time(a) - time(b));
  const localRepos = [...new Set(commits.map((c) => c.repo))];

  const top = gh.repos[0];
  const funniest = overrides.funniestCommitSha
    ? commits.find((c) => c.sha.startsWith(overrides.funniestCommitSha))
    : null;
  if (overrides.funniestCommitSha && !funniest) throw new Error(`funniestCommitSha ${overrides.funniestCommitSha} introuvable`);

  const data = {
    year: YEAR,
    generatedAt: new Date().toISOString(),
    user: { ...gh.user, name: overrides.name ?? gh.user.name },
    totals: gh.totals,
    calendar: gh.calendar,
    streak: longestStreak(gh.calendar),
    bestDay: bestDay(gh.calendar),
    lines: { ...sumLines(commits), repos: localRepos },
    hours: hourHistogram(commits),
    weekdays: weekdayHistogram(commits),
    persona: persona(commits),
    languages: languageShares(commits),
    projectOfYear: top
      ? { name: top.name, commits: top.commits, prs: top.prs, url: top.url, description: top.description }
      : null,
    repos: gh.repos.map(({ name, owner, commits: n, prs }) => ({ name, owner, commits: n, prs })),
    openSource: gh.openSource,
    commitWords: topWords(commits.map((c) => c.message)),
    funniestCommit: funniest ? pick(funniest) : null,
    history: gh.history,
    firstCommit: pick(commits[0]),
    lastCommit: pick(commits[commits.length - 1]),
  };

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`\nÉcrit : ${OUT}`);
  console.log(`  ${data.totals.contributions} contributions, ${data.totals.commits} commits, série ${data.streak.length} j, meilleur jour ${data.bestDay.date} (${data.bestDay.count})`);
  console.log(`  ${commits.length} commits locaux, +${data.lines.added} / -${data.lines.deleted} lignes, persona ${data.persona.id}`);

  if (!overrides.funniestCommitSha) {
    console.log('\nfunniestCommit est null. Candidats (mettre le SHA choisi dans scripts/wrapped/overrides.json) :');
    for (const c of funnyCandidates(commits)) console.log(`  ${c.sha.slice(0, 10)}  ${c.repo.padEnd(12)} ${c.message}`);
  }
}

await main();
