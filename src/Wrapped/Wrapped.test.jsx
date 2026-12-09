import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import fixture from './__fixtures__/wrapped-sample.json';
import { CARDS } from './cards';
import WrappedPage from './WrappedPage';
import LinesCard from './cards/LinesCard';
import OpenSourceCard from './cards/OpenSourceCard';
import { formatNumber, waffle } from './format';

const card = (id) => CARDS.find((c) => c.id === id);

function renderPage(search = '', data = fixture) {
  return render(
    <MemoryRouter initialEntries={[`/wrapped${search}`]}>
      <WrappedPage data={data} />
    </MemoryRouter>
  );
}

const currentCard = (container) => container.querySelector('.wrapped-card').getAttribute('data-card-id');

describe('CARDS', () => {
  test('keeps the planned order', () => {
    expect(CARDS.map((c) => c.id)).toEqual([
      'intro', 'totals', 'heatmap', 'lines', 'hours', 'project',
      'languages', 'opensource', 'history', 'recap',
    ]);
  });

  test('every card is available on the full fixture', () => {
    for (const c of CARDS) expect(c.isAvailable(fixture)).toBe(true);
  });

  test('opensource is not available when openSource is empty', () => {
    expect(card('opensource').isAvailable({ ...fixture, openSource: [] })).toBe(false);
    expect(card('opensource').isAvailable({ ...fixture, openSource: null })).toBe(false);
  });

  test('a missing field removes its card instead of crashing', () => {
    const data = { ...fixture, lines: null, projectOfYear: null, history: [], languages: [] };
    expect(card('lines').isAvailable(data)).toBe(false);
    expect(card('project').isAvailable(data)).toBe(false);
    expect(card('history').isAvailable(data)).toBe(false);
    expect(card('languages').isAvailable(data)).toBe(false);
  });
});

describe('format', () => {
  test('formats numbers the French way', () => {
    expect(formatNumber(1195)).toMatch(/^1\s195$/);
  });

  test('waffle gives exactly 100 squares', () => {
    const cells = waffle(fixture.languages, 5);
    expect(cells.reduce((s, c) => s + c.squares, 0)).toBe(100);
  });
});

describe('LinesCard', () => {
  test('says the lines only cover local repos', () => {
    render(<LinesCard data={fixture} />);
    expect(screen.getByText(/dans mes repos/)).toBeInTheDocument();
  });
});

describe('WrappedPage', () => {
  test('shows the totals from the JSON', () => {
    const { container } = renderPage('?card=totals');
    expect(currentCard(container)).toBe('totals');
    const text = container.querySelector('.wrapped-card').textContent;
    expect(text).toContain(formatNumber(fixture.totals.contributions));
    expect(text).toContain(formatNumber(fixture.totals.commits));
    expect(text).toContain(formatNumber(fixture.totals.activeDays));
  });

  test('ArrowRight goes to the next card, ArrowLeft back', () => {
    const { container } = renderPage();
    expect(currentCard(container)).toBe('intro');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(currentCard(container)).toBe('totals');
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(currentCard(container)).toBe('intro');
  });

  test('skips unavailable cards in the story', () => {
    const { container } = renderPage('?card=lines', { ...fixture, openSource: [] });
    expect(currentCard(container)).toBe('lines');
    const ids = [];
    for (let i = 0; i < 6; i++) {
      fireEvent.keyDown(window, { key: 'ArrowRight' });
      ids.push(currentCard(container));
    }
    expect(ids).not.toContain('opensource');
  });

  test('?export=1&card=recap renders a single card', () => {
    const { container } = renderPage('?export=1&card=recap');
    const cards = container.querySelectorAll('.wrapped-card');
    expect(cards).toHaveLength(1);
    expect(cards[0].getAttribute('data-card-id')).toBe('recap');
    expect(container.querySelector('.wrapped-story')).toBeNull();
  });

  test('?export=all stacks every available card', () => {
    const { container } = renderPage('?export=all');
    expect(container.querySelectorAll('.wrapped-card')).toHaveLength(CARDS.length);
  });

  test('the recap grid offers the PNGs and the PDF', () => {
    renderPage('?card=recap');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByRole('link', { name: /PDF/ })).toHaveAttribute('href', '/wrapped-2026/wrapped-2026-carrousel.pdf');
    const pngs = screen.getAllByRole('link', { name: /PNG/ });
    expect(pngs).toHaveLength(CARDS.length);
    expect(pngs[0]).toHaveAttribute('href', '/wrapped-2026/cards/01-intro.png');
  });

  test('without data, says the numbers are not generated yet', () => {
    renderPage('', null);
    expect(screen.getByText(/pas encore/)).toBeInTheDocument();
  });
});

describe('OpenSourceCard', () => {
  test('hides repos with no merged PR', () => {
    const openSource = [
      { repo: 'perber/leafwiki', prs: 15, merged: 11, url: '' },
      { repo: 'a/zero', prs: 1, merged: 0, url: '' },
    ];
    render(<OpenSourceCard data={{ ...fixture, openSource }} />);
    expect(screen.getByText('leafwiki')).toBeInTheDocument();
    expect(screen.queryByText('zero')).not.toBeInTheDocument();
  });
});
