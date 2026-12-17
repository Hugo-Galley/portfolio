import { render, screen } from '@testing-library/react';
import fixture from './__fixtures__/wrapped-sample.json';
import { scopeNote } from './format';
import LinesCard from './cards/LinesCard';
import LanguagesCard from './cards/LanguagesCard';
import ProjectCard from './cards/ProjectCard';
import RecapCard from './cards/RecapCard';
import HoursCard from './cards/HoursCard';

const visitor = {
  ...fixture,
  scope: 'public',
  user: { ...fixture.user, login: 'perber' },
  lines: { added: 10, deleted: 2, repos: ['a', 'b', 'c'], capped: false },
  timeZone: 'Europe/Paris',
};

describe('scopeNote', () => {
  test('names how many public repos were read', () => {
    expect(scopeNote(visitor)).toBe('dans tes 3 plus gros repos publics');
    expect(scopeNote({ ...visitor, lines: { ...visitor.lines, repos: ['a'] } })).toBe('dans ton repo public principal');
  });
  test('says when the history was capped', () => {
    expect(scopeNote({ ...visitor, lines: { ...visitor.lines, capped: true } }))
      .toBe('dans tes 3 plus gros repos publics, sur 200 commits max par mois et par repo');
  });
  test('is null for Hugo', () => {
    expect(scopeNote(fixture)).toBeNull();
  });
});

describe('a visitor\'s cards speak to them', () => {
  test('lines', () => {
    render(<LinesCard data={visitor} />);
    expect(screen.getByText('dans tes 3 plus gros repos publics')).toBeInTheDocument();
    expect(screen.queryByText(/mes repos/)).not.toBeInTheDocument();
  });
  test('languages', () => {
    render(<LanguagesCard data={visitor} />);
    expect(screen.getByText('dans tes 3 plus gros repos publics')).toBeInTheDocument();
  });
  test('project', () => {
    render(<ProjectCard data={visitor} />);
    expect(screen.getByText('de tes commits')).toBeInTheDocument();
  });
  test('recap', () => {
    render(<RecapCard data={visitor} />);
    expect(screen.getByRole('heading', { name: 'Ton 2026' })).toBeInTheDocument();
  });
  test('hours names the time zone', () => {
    render(<HoursCard data={{ ...visitor, hours: fixture.hours, persona: fixture.persona }} />);
    expect(screen.getByText('heures en Europe/Paris · 2026')).toBeInTheDocument();
  });
  test('the footer is the Wrapped home, for everyone', () => {
    render(<RecapCard data={visitor} />);
    expect(screen.getByText('galleyhugo.com/wrapped')).toBeInTheDocument();
  });
});

describe('Hugo\'s cards are unchanged', () => {
  test('first person and the plain address', () => {
    render(<RecapCard data={fixture} />);
    expect(screen.getByRole('heading', { name: 'Mon 2026' })).toBeInTheDocument();
    expect(screen.getByText('galleyhugo.com/wrapped')).toBeInTheDocument();
  });
  test('no time zone line', () => {
    render(<HoursCard data={fixture} />);
    expect(screen.queryByText(/heures en/)).not.toBeInTheDocument();
  });
});

describe('HistoryCard', () => {
  test('shows at most the last 5 years, so the bars always fit', async () => {
    const { default: HistoryCard } = await import('./cards/HistoryCard');
    const history = Array.from({ length: 14 }, (_, i) => ({ year: 2013 + i, contributions: i + 1 }));
    const { container } = render(<HistoryCard data={{ ...fixture, history }} />);
    expect([...container.querySelectorAll('.history-year')].map((n) => n.textContent)).toEqual(['2022', '2023', '2024', '2025', '2026']);
    expect(screen.getByText('depuis 2022')).toBeInTheDocument();
  });
});
