// Reads Hugo's commits from local clones with `git log` (read only).
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const GIT_FORMAT = '@@%H|%aI|%an|%ae|%s';

const HUGO_NAMES = new Set(['freaks', 'galley hugo', 'hugo galley']);
const HUGO_EMAILS = new Set([
  'galleyhugo@icloud.com',
  'contact@galleyhugo.com',
  '99678890+hugo-galley@users.noreply.github.com',
]);
const EXCLUDED = new Set(['dependabot[bot]', 'claude']);

export function isHugo(name = '', email = '') {
  const n = name.trim().toLowerCase();
  if (EXCLUDED.has(n)) return false;
  return HUGO_NAMES.has(n) || HUGO_EMAILS.has(email.trim().toLowerCase());
}

// `src/{old => new}/a.js` and `old.py => new.py` become the new path.
function renamedPath(path) {
  if (!path.includes(' => ')) return path;
  const braces = path.replace(/\{[^{}]* => ([^{}]*)\}/g, '$1').replace(/\/\//g, '/');
  if (!braces.includes(' => ')) return braces;
  return braces.split(' => ').pop();
}

// Parses `git log --numstat --format='@@%H|%aI|%an|%ae|%s'`.
// hour and weekday are read from the author's own offset, never converted to UTC.
export function parseGitLog(raw, repo) {
  const commits = [];
  let current = null;
  for (const line of raw.split('\n')) {
    if (line.startsWith('@@')) {
      const [sha, date, name, email, ...subject] = line.slice(2).split('|');
      const [y, m, d] = date.slice(0, 10).split('-').map(Number);
      current = {
        sha, repo, date, name, email,
        hour: Number(date.slice(11, 13)),
        weekday: (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7,
        message: subject.join('|'),
        files: [],
      };
      commits.push(current);
      continue;
    }
    const match = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(line);
    if (current && match) {
      current.files.push({
        path: renamedPath(match[3]),
        added: match[1] === '-' ? 0 : Number(match[1]),
        deleted: match[2] === '-' ? 0 : Number(match[2]),
      });
    }
  }
  return commits;
}

// Every folder of `root` that is a git clone. Worktrees (a `.git` file, like the
// numera-* folders) share their clone's history, so they are left out.
export function listRepos(root) {
  return readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory() && statSafe(join(root, e.name, '.git'))?.isDirectory())
    .map((e) => ({ name: e.name, path: join(root, e.name) }))
    // shortest name first, so a commit seen in leafwiki and leafwik_original is kept as leafwiki
    .sort((a, b) => a.name.length - b.name.length || a.name.localeCompare(b.name));
}

function statSafe(path) {
  try { return statSync(path); } catch { return null; }
}

const git = (repoPath, args) =>
  execFileSync('git', ['-C', repoPath, ...args], { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });

// The default branch, local and remote (the local one may be ahead).
// Not `--all`: GitHub squash-merges copy every branch commit onto main, so
// reading the branches too would count the same lines twice. This also
// matches what GitHub counts as commits (default branch only).
export function defaultRevs(repoPath) {
  let remote = '';
  try { remote = git(repoPath, ['symbolic-ref', '-q', '--short', 'refs/remotes/origin/HEAD']).trim(); } catch { /* no origin/HEAD */ }
  if (!remote) return ['HEAD'];
  const local = remote.replace(/^origin\//, '');
  try {
    git(repoPath, ['rev-parse', '-q', '--verify', `refs/heads/${local}`]);
    return [remote, local];
  } catch {
    return [remote];
  }
}

export function readCommits(repoPath, repo, year) {
  const raw = git(repoPath, [
    'log', '--no-merges', ...defaultRevs(repoPath),
    `--since=${year}-01-01T00:00:00`, `--until=${year + 1}-01-01T00:00:00`,
    '--numstat', `--format=${GIT_FORMAT}`, '--',
  ]);
  return parseGitLog(raw, repo)
    .filter((c) => isHugo(c.name, c.email))
    .filter((c) => c.date.startsWith(String(year)));
}
