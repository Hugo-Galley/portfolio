// Pure stat functions for the GitHub Wrapped. No I/O here: everything is testable.
// Commit = {sha, repo, date (ISO with offset), hour 0-23, weekday 0-6 (0 = Monday), message, files: {path, added, deleted}[]}

// Longest run of consecutive days with count > 0. Zero days (including future
// days of the calendar) break a run and never count as active.
export function longestStreak(days) {
  let best = { length: 0, start: '', end: '' };
  let length = 0;
  let start = '';
  for (const { date, count } of days) {
    if (count > 0) {
      if (length === 0) start = date;
      length += 1;
      if (length > best.length) best = { length, start, end: date };
    } else {
      length = 0;
    }
  }
  return best;
}

export function bestDay(days) {
  let best = { date: '', count: 0 };
  for (const { date, count } of days) if (count > best.count) best = { date, count };
  return best;
}

// The same commit can live in several clones (leafwiki / leafwik_original, numera-*).
export function dedupeBySha(commits) {
  const seen = new Set();
  return commits.filter((c) => {
    if (seen.has(c.sha)) return false;
    seen.add(c.sha);
    return true;
  });
}

const LOCKFILES = new Set([
  'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'poetry.lock', 'go.sum',
  'Cargo.lock', 'Gemfile.lock', 'composer.lock', 'Pipfile.lock', 'uv.lock',
  'Package.resolved', 'bun.lockb',
]);
const GENERATED_DIRS = new Set([
  'build', 'dist', 'node_modules', 'vendor', '.next', 'coverage', '__pycache__',
  'generated', 'snapshots', '__snapshots__',
]);
const BINARY_EXT = /\.(png|jpe?g|gif|webp|avif|ico|icns|svg|pdf|woff2?|ttf|otf|eot|mp3|mp4|mov|webm|zip|gz|tar|db|sqlite3?|pyc)$/i;

// Lockfiles, build output, minified and binary files would inflate the line counts.
export function isCountedFile(path) {
  const parts = path.split('/');
  const base = parts[parts.length - 1];
  if (LOCKFILES.has(base)) return false;
  if (parts.slice(0, -1).some((p) => GENERATED_DIRS.has(p))) return false;
  if (/\.min\.(js|css)$/i.test(base) || /\.(map|snap)$/i.test(base)) return false;
  if (BINARY_EXT.test(base)) return false;
  return true;
}

const LANGUAGES = {
  py: 'Python', js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript',
  ts: 'TypeScript', tsx: 'TypeScript', go: 'Go', swift: 'Swift',
  css: 'CSS', scss: 'CSS', html: 'HTML', sh: 'Shell', sql: 'SQL', md: 'Markdown',
};

export function languageOf(path) {
  const base = path.split('/').pop();
  const dot = base.lastIndexOf('.');
  if (dot <= 0) return null;
  return LANGUAGES[base.slice(dot + 1).toLowerCase()] ?? null;
}

function countedFiles(commits) {
  return commits.flatMap((c) => c.files ?? []).filter((f) => isCountedFile(f.path));
}

export function sumLines(commits) {
  let added = 0;
  let deleted = 0;
  for (const f of countedFiles(commits)) {
    added += f.added;
    deleted += f.deleted;
  }
  return { added, deleted };
}

// Lines touched (added + deleted) per language, in counted files with a known language.
export function languageShares(commits) {
  const byLang = new Map();
  for (const f of countedFiles(commits)) {
    const name = languageOf(f.path);
    if (!name) continue;
    byLang.set(name, (byLang.get(name) ?? 0) + f.added + f.deleted);
  }
  const total = [...byLang.values()].reduce((a, b) => a + b, 0);
  return [...byLang.entries()]
    .map(([name, lines]) => ({ name, lines, share: total ? Math.round((lines / total) * 1000) / 10 : 0 }))
    .filter((l) => l.lines > 0)
    .sort((a, b) => b.lines - a.lines);
}

export function hourHistogram(commits) {
  const h = Array(24).fill(0);
  for (const c of commits) h[c.hour] += 1;
  return h;
}

export function weekdayHistogram(commits) {
  const w = Array(7).fill(0);
  for (const c of commits) w[c.weekday] += 1;
  return w;
}

const pct = (n, total) => Math.round((n / total) * 100);

export function persona(commits) {
  const total = commits.length;
  if (!total) return { id: 'daytime', label: 'Codeur de journée', detail: '' };
  const night = commits.filter((c) => c.hour >= 22 || c.hour <= 4).length;
  const early = commits.filter((c) => c.hour >= 5 && c.hour <= 8).length;
  const weekend = commits.filter((c) => c.weekday >= 5).length;
  const day = commits.filter((c) => c.hour >= 9 && c.hour < 18).length;
  if (night / total >= 0.3)
    return { id: 'night-owl', label: 'Oiseau de nuit', detail: `${pct(night, total)} % de tes commits entre 22h et 5h` };
  if (early / total >= 0.25)
    return { id: 'early-bird', label: 'Lève-tôt', detail: `${pct(early, total)} % de tes commits entre 5h et 9h` };
  if (weekend / total >= 0.35)
    return { id: 'weekend', label: 'Codeur du week-end', detail: `${pct(weekend, total)} % de tes commits le week-end` };
  return { id: 'daytime', label: 'Codeur de journée', detail: `${pct(day, total)} % de tes commits entre 9h et 18h` };
}

const STOPWORDS = new Set([
  // conventional-commit prefixes
  'feat', 'fix', 'chore', 'docs', 'refactor', 'test', 'tests', 'style', 'perf', 'build', 'ci', 'merge', 'revert', 'wip',
  // git noise
  'pull', 'request', 'branch', 'main', 'master', 'from', 'into', 'remote', 'tracking',
  // French
  'les', 'des', 'une', 'pour', 'dans', 'sur', 'avec', 'par', 'pas', 'plus', 'qui', 'que', 'est', 'aux', 'ses', 'son',
  'sans', 'mais', 'ou', 'et', 'du', 'au', 'ne', 'en', 'ce', 'cette', 'ces', 'leur', 'leurs', 'tout', 'tous', 'quand',
  'puis', 'apres', 'après', 'avant', 'entre', 'depuis', 'comme', 'mes', 'mon', 'mais',
  // English
  'the', 'and', 'for', 'with', 'from', 'into', 'this', 'that', 'are', 'was', 'not', 'but', 'all', 'when', 'its',
  'add', 'use', 'via', 'off', 'out', 'new', 'old',
]);

// Most frequent words in commit messages, without prefixes, stopwords or words under 3 letters.
export function topWords(messages, n = 10) {
  const counts = new Map();
  for (const message of messages) {
    const text = message.toLowerCase().replace(/^[a-z]+(\([^)]*\))?!?:\s*/, ' ');
    for (const word of text.split(/[^\p{L}\p{N}-]+/u)) {
      const w = word.replace(/^-+|-+$/g, '');
      if (w.length < 3 || /^\d+$/.test(w) || STOPWORDS.has(w)) continue;
      counts.set(w, (counts.get(w) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, n);
}
