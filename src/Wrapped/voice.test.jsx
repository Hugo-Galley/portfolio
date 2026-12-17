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
    expect(screen.getByText('Heures en Europe/Paris')).toBeInTheDocument();
  });
  test('the footer is the visitor\'s own address', () => {
    render(<RecapCard data={visitor} />);
    expect(screen.getByText('galleyhugo.com/wrapped/perber')).toBeInTheDocument();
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
    expect(screen.queryByText(/Heures en/)).not.toBeInTheDocument();
  });
});
