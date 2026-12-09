import {
  longestStreak, bestDay, dedupeBySha, isCountedFile, languageOf, sumLines,
  languageShares, hourHistogram, weekdayHistogram, persona, topWords,
} from './stats.mjs';

const days = (pairs) => pairs.map(([date, count]) => ({ date, count }));

test('longestStreak ignores trailing zero days', () => {
  const d = days([['2026-01-01',1],['2026-01-02',2],['2026-01-03',0],['2026-01-04',3],['2026-01-05',1],['2026-01-06',4],['2026-01-07',0]]);
  expect(longestStreak(d)).toEqual({ length: 3, start: '2026-01-04', end: '2026-01-06' });
});

test('longestStreak keeps the first of two equal streaks and survives future zeros', () => {
  const d = days([['2026-12-07',1],['2026-12-08',1],['2026-12-09',0],['2026-12-10',1],['2026-12-11',1],['2026-12-12',0],['2026-12-13',0]]);
  expect(longestStreak(d)).toEqual({ length: 2, start: '2026-12-07', end: '2026-12-08' });
  expect(longestStreak(days([['2026-01-01',0]]))).toEqual({ length: 0, start: '', end: '' });
});

test('bestDay returns the first day with the highest count', () => {
  expect(bestDay(days([['2026-01-01',2],['2026-01-02',5],['2026-01-03',5]]))).toEqual({ date: '2026-01-02', count: 5 });
});

test('dedupeBySha keeps one copy of a sha seen in two clones', () => {
  expect(dedupeBySha([{sha:'a',repo:'leafwiki'},{sha:'a',repo:'leafwik_original'},{sha:'b',repo:'x'}])).toHaveLength(2);
});

test('isCountedFile excludes generated files', () => {
  for (const p of ['package-lock.json','yarn.lock','pnpm-lock.yaml','poetry.lock','go.sum','build/x.js','dist/a.css','a.min.js','x.png'])
    expect(isCountedFile(p)).toBe(false);
  expect(isCountedFile('src/App.jsx')).toBe(true);
});

test('isCountedFile excludes generated code and test snapshots', () => {
  for (const p of ['frontend/src/lib/api/generated/openapi.json','frontend/src/lib/api/generated/schema.d.ts',
                   'backend/tests/snapshots/analytics/a.json','src/__snapshots__/App.test.jsx.snap'])
    expect(isCountedFile(p)).toBe(false);
  expect(isCountedFile('backend/tests/test_api.py')).toBe(true);
});

test('languageOf maps extensions', () => {
  expect(languageOf('a.py')).toBe('Python'); expect(languageOf('a.jsx')).toBe('JavaScript');
  expect(languageOf('a.tsx')).toBe('TypeScript'); expect(languageOf('a.go')).toBe('Go');
  expect(languageOf('a.swift')).toBe('Swift'); expect(languageOf('README')).toBeNull();
});

const commit = (files, extra = {}) => ({ sha: Math.random().toString(), hour: 12, weekday: 1, files, ...extra });

test('sumLines counts only counted files', () => {
  const c = [commit([{path:'a.py',added:10,deleted:2},{path:'package-lock.json',added:5000,deleted:4000}]),
             commit([{path:'b.jsx',added:3,deleted:1}])];
  expect(sumLines(c)).toEqual({ added: 13, deleted: 3 });
});

test('languageShares sorts by lines and rounds share to 1 decimal', () => {
  const c = [commit([{path:'a.py',added:2,deleted:0},{path:'b.go',added:1,deleted:0},{path:'README',added:100,deleted:0}])];
  expect(languageShares(c)).toEqual([
    { name: 'Python', lines: 2, share: 66.7 },
    { name: 'Go', lines: 1, share: 33.3 },
  ]);
});

test('hour and weekday histograms', () => {
  const c = [commit([], {hour:23, weekday:6}), commit([], {hour:23, weekday:0}), commit([], {hour:0, weekday:6})];
  const h = hourHistogram(c);
  expect(h).toHaveLength(24); expect(h[23]).toBe(2); expect(h[0]).toBe(1);
  const w = weekdayHistogram(c);
  expect(w).toHaveLength(7); expect(w[6]).toBe(2); expect(w[0]).toBe(1);
});

test('persona night owl when >=30% of commits between 22h and 4h', () => {
  const c = h => ({hour:h, weekday:1});
  expect(persona([c(23),c(1),c(2),c(14),c(15)]).id).toBe('night-owl');
});

test('persona falls through early-bird, weekend, daytime', () => {
  const c = (hour, weekday = 1) => ({ hour, weekday });
  expect(persona([c(6),c(14),c(15),c(16)]).id).toBe('early-bird');
  const w = persona([c(14,5),c(14,6),c(14,1)]);
  expect(w.id).toBe('weekend');
  expect(w.detail).toBe('67 % de tes commits le week-end');
  const d = persona([c(14),c(15)]);
  expect(d).toEqual({ id: 'daytime', label: 'Codeur de journée', detail: '100 % de tes commits entre 9h et 18h' });
});

test('topWords drops conventional prefixes and stopwords', () => {
  const w = topWords(['feat: ajouter le budget','fix: le budget','feat(api): budget mensuel']);
  expect(w[0]).toEqual({word:'budget', count:3});
  expect(w.map(x=>x.word)).not.toContain('feat');
  expect(w.map(x=>x.word)).not.toContain('le');
});
