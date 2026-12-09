import { parseGitLog, isHugo } from './git.mjs';

const RAW = [
  '@@aaa111|2026-03-14T23:15:02+01:00|Freaks|galleyhugo@icloud.com|feat: budget | mensuel',
  '',
  '12\t3\tsrc/App.jsx',
  '-\t-\tpublic/logo.png',
  '@@bbb222|2026-03-16T08:05:00-07:00|Galley Hugo|contact@galleyhugo.com|fix: oups',
  '',
  '1\t0\tREADME.md',
  '',
].join('\n');

test('parseGitLog reads sha, local hour, weekday and files', () => {
  const commits = parseGitLog(RAW, 'numera');
  expect(commits).toHaveLength(2);
  const [a, b] = commits;
  expect(a).toMatchObject({
    sha: 'aaa111', repo: 'numera', date: '2026-03-14T23:15:02+01:00',
    hour: 23, weekday: 5, name: 'Freaks', email: 'galleyhugo@icloud.com', message: 'feat: budget | mensuel',
  });
  expect(a.files).toEqual([
    { path: 'src/App.jsx', added: 12, deleted: 3 },
    { path: 'public/logo.png', added: 0, deleted: 0 },
  ]);
  // 08:05 in UTC-7 is 15:05 UTC: the hour must stay the author's local one.
  expect(b).toMatchObject({ sha: 'bbb222', hour: 8, weekday: 0 });
  expect(b.files).toEqual([{ path: 'README.md', added: 1, deleted: 0 }]);
});

test('parseGitLog keeps the destination of a renamed file', () => {
  const raw = '@@ccc|2026-01-05T10:00:00+01:00|Freaks|galleyhugo@icloud.com|refactor\n\n4\t1\tsrc/{old => new}/a.js\n2\t2\tb.py => c.py\n';
  expect(parseGitLog(raw, 'x')[0].files.map((f) => f.path)).toEqual(['src/new/a.js', 'c.py']);
});

test('isHugo matches his names and emails, not bots', () => {
  expect(isHugo('dependabot[bot]', '49699333+dependabot[bot]@users.noreply.github.com')).toBe(false);
  expect(isHugo('Claude', 'noreply@anthropic.com')).toBe(false);
  expect(isHugo('Freaks', 'galleyhugo@icloud.com')).toBe(true);
  expect(isHugo('Someone', '99678890+Hugo-Galley@users.noreply.github.com')).toBe(true);
  expect(isHugo('Galley Hugo', 'other@example.com')).toBe(true);
  expect(isHugo('Pitou', 'pitou@example.com')).toBe(false);
});
