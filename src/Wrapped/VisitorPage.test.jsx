import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import fixture from './__fixtures__/wrapped-sample.json';
import VisitorPage from './VisitorPage';
import WrappedPage from './WrappedPage';
import WrappedHome from './WrappedHome';
import YourTurn from './YourTurn';
import { trackEvent } from '../hooks/useUmami';

vi.mock('../hooks/useUmami', () => ({ trackEvent: vi.fn() }));
beforeEach(() => trackEvent.mockClear());

// What the Worker sends: no hours, weekdays or persona, dates in UTC.
const { hours, weekdays, persona, ...rest } = fixture;
const API_DATA = {
  ...rest,
  scope: 'public',
  user: { ...fixture.user, login: 'perber', name: 'Per' },
  lines: { added: 10, deleted: 2, repos: ['leafwiki'], capped: false },
  commitDates: ['2026-07-01T21:30:00Z', '2026-07-02T21:10:00Z', '2026-07-04T09:00:00Z'],
};

const reply = (status, body) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

function renderAt(path, fetchImpl = reply(200, API_DATA)) {
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/wrapped" element={<WrappedHome example={fixture} />} />
        <Route path="/wrapped/:login" element={<VisitorPage api="http://api.test" fetchImpl={fetchImpl} owner={<WrappedPage data={fixture} />} />} />
      </Routes>
    </MemoryRouter>
  );
  return { ...view, fetchImpl };
}

const currentCard = (container) => container.querySelector('.ws-stage .wrapped-card')?.getAttribute('data-card-id');
const goTo = async (container, id) => {
  await waitFor(() => expect(currentCard(container)).toBe('intro'));
  for (let i = 0; i < 12 && currentCard(container) !== id; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(currentCard(container)).toBe(id);
};

describe('VisitorPage', () => {
  test('asks the API for the login and plays the same story', async () => {
    const { container, fetchImpl } = renderAt('/wrapped/perber');
    expect(screen.getByText(/@perber/)).toBeInTheDocument();
    await waitFor(() => expect(currentCard(container)).toBe('intro'));
    expect(fetchImpl).toHaveBeenCalledWith('http://api.test/v1/wrapped/perber', expect.anything());
    expect(container.querySelector('.wrapped-frame.is-playing')).not.toBeNull();
  });

  test('with the default fetch, asks the API only once', async () => {
    const fetchSpy = reply(200, API_DATA);
    vi.stubGlobal('fetch', fetchSpy);
    try {
      const { container } = render(
        <MemoryRouter initialEntries={['/wrapped/perber']}>
          <Routes><Route path="/wrapped/:login" element={<VisitorPage api="http://api.test" />} /></Routes>
        </MemoryRouter>
      );
      await waitFor(() => expect(currentCard(container)).toBe('intro'));
      await new Promise((r) => setTimeout(r, 50));
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test('computes the hours in the chosen time zone and lets the visitor change it', async () => {
    const { container } = renderAt('/wrapped/perber');
    await goTo(container, 'hours');
    const picker = screen.getByLabelText('Fuseau horaire');
    fireEvent.change(picker, { target: { value: 'UTC' } });
    expect(screen.getByText('heures en UTC · 2026')).toBeInTheDocument();
    fireEvent.change(picker, { target: { value: 'Europe/Paris' } });
    expect(screen.getByText('heures en Europe/Paris · 2026')).toBeInTheDocument();
  });

  test('sends the login to no statistics', async () => {
    const { container } = renderAt('/wrapped/Perber');
    await waitFor(() => expect(currentCard(container)).toBe('intro'));
    expect(trackEvent).not.toHaveBeenCalled();
  });

  test('an invalid login is refused in the browser, without asking the Worker', async () => {
    const { fetchImpl } = renderAt('/wrapped/not--valid');
    expect(await screen.findByText(/pas un pseudo GitHub valide/)).toBeInTheDocument();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test('a Worker that never answers ends on a message, not an endless loading screen', async () => {
    const hanging = vi.fn((url, { signal }) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    }));
    render(
      <MemoryRouter initialEntries={['/wrapped/perber']}>
        <Routes><Route path="/wrapped/:login" element={<VisitorPage api="http://api.test" fetchImpl={hanging} timeoutMs={50} />} /></Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText(/trop de temps/)).toBeInTheDocument();
  });

  test('an organisation gets its own message', async () => {
    renderAt('/wrapped/vercel', reply(404, { error: 'organization', message: "C'est le compte d'une organisation : le Wrapped se fait avec un compte personnel." }));
    expect(await screen.findByText(/compte d'une organisation/)).toBeInTheDocument();
  });

  test('an unknown login says so', async () => {
    renderAt('/wrapped/ghost', reply(404, { error: 'not_found', message: "Ce pseudo GitHub n'existe pas." }));
    expect(await screen.findByText(/n'existe pas/)).toBeInTheDocument();
    expect(screen.getByLabelText('Ton pseudo GitHub')).toBeInTheDocument();
  });

  test('a rate limit says to wait', async () => {
    renderAt('/wrapped/perber', reply(429, { error: 'rate_limited', message: 'Trop de demandes, réessaie dans une minute.' }));
    expect(await screen.findByText(/Trop de demandes/)).toBeInTheDocument();
  });

  test('a network failure does not leave a blank page', async () => {
    renderAt('/wrapped/perber', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    expect(await screen.findByText(/réessaie/)).toBeInTheDocument();
  });

  test('a year without public contributions says so instead of an empty story', async () => {
    const empty = { ...API_DATA, totals: { ...API_DATA.totals, contributions: 0 }, calendar: [], commitDates: [], lines: null, languages: [], projectOfYear: null, openSource: [], history: [] };
    renderAt('/wrapped/quiet', reply(200, empty));
    expect(await screen.findByText(/aucune contribution publique en 2026/)).toBeInTheDocument();
  });

  test('Hugo\'s own login shows his full Wrapped, from his own numbers', async () => {
    const { container, fetchImpl } = renderAt('/wrapped/HUGO-galley');
    await waitFor(() => expect(container.querySelector('.wrapped-story')).not.toBeNull());
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: /Wrapped 2026 de Hugo Galley/ })).toBeInTheDocument();
  });

  test('the grid offers each card as a PNG made in the browser, and no PDF', async () => {
    const { container } = renderAt('/wrapped/perber');
    await waitFor(() => expect(currentCard(container)).toBe('intro'));
    fireEvent.keyDown(window, { key: 'End' });
    expect(screen.getByRole('heading', { name: /Ton 2026 en/ })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Télécharger en PNG/ }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: /PDF/ })).not.toBeInTheDocument();
  });
});

describe('WrappedHome', () => {
  test('/wrapped is the home for everyone: a GitHub login field', () => {
    renderAt('/wrapped');
    expect(screen.getByRole('heading', { level: 1, name: /Wrapped 2026/ })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Ton pseudo GitHub'), { target: { value: 'perber' } });
    fireEvent.click(screen.getByRole('button', { name: /Voir mon Wrapped/ }));
    expect(screen.getByText(/@perber/)).toBeInTheDocument();
  });

  test('shows example cards, without a link to Hugo\'s page', () => {
    renderAt('/wrapped');
    expect(document.querySelectorAll('.wh-example .wrapped-card').length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: /Wrapped de Hugo/ })).not.toBeInTheDocument();
  });

  test('says nothing about counting logins: none are kept', () => {
    renderAt('/wrapped');
    expect(screen.queryByText(/pseudos consultés/)).not.toBeInTheDocument();
  });

  test('without Hugo\'s numbers, the home still works', () => {
    render(<MemoryRouter><WrappedHome example={null} /></MemoryRouter>);
    expect(screen.getByLabelText('Ton pseudo GitHub')).toBeInTheDocument();
  });
});

describe('YourTurn', () => {
  const renderForm = () => render(
    <MemoryRouter initialEntries={['/wrapped']}>
      <Routes>
        <Route path="/wrapped" element={<YourTurn />} />
        <Route path="/wrapped/:login" element={<p>page de visiteur</p>} />
      </Routes>
    </MemoryRouter>
  );

  test('goes to the visitor\'s page', () => {
    renderForm();
    fireEvent.change(screen.getByLabelText('Ton pseudo GitHub'), { target: { value: ' @perber ' } });
    fireEvent.click(screen.getByRole('button', { name: /Voir mon Wrapped/ }));
    expect(screen.getByText('page de visiteur')).toBeInTheDocument();
  });

  test('with the session recorder running, loads the page for real so the recorder stops', () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    window.__umamiRecorder = true;
    try {
      renderForm();
      fireEvent.change(screen.getByLabelText('Ton pseudo GitHub'), { target: { value: 'perber' } });
      fireEvent.click(screen.getByRole('button', { name: /Voir mon Wrapped/ }));
      expect(assign).toHaveBeenCalledWith('/wrapped/perber');
      expect(screen.queryByText('page de visiteur')).not.toBeInTheDocument();
    } finally {
      delete window.__umamiRecorder;
      vi.unstubAllGlobals();
    }
  });

  test('refuses an invalid login without leaving', () => {
    renderForm();
    fireEvent.change(screen.getByLabelText('Ton pseudo GitHub'), { target: { value: 'a--b' } });
    fireEvent.click(screen.getByRole('button', { name: /Voir mon Wrapped/ }));
    expect(screen.getByRole('alert')).toHaveTextContent(/pas un pseudo GitHub/);
  });
});

describe('the story', () => {
  test('changing the time zone with the arrow keys does not move the story', async () => {
    const { container } = renderAt('/wrapped/perber');
    await goTo(container, 'hours');
    fireEvent.keyDown(screen.getByLabelText('Fuseau horaire'), { key: 'ArrowRight' });
    expect(currentCard(container)).toBe('hours');
  });

  test('the time zone picker sits in the top bar, never over the card', async () => {
    const { container } = renderAt('/wrapped/perber');
    await goTo(container, 'hours');
    expect(container.querySelector('.ws-top').contains(screen.getByLabelText('Fuseau horaire'))).toBe(true);
  });

  test('no "Et toi ?" pop-up on the recap card', async () => {
    const { container } = renderAt('/wrapped/perber');
    await goTo(container, 'recap');
    expect(screen.queryByRole('button', { name: 'Et toi ?' })).not.toBeInTheDocument();
  });
});
