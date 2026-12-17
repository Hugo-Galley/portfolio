import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import fixture from './__fixtures__/wrapped-sample.json';
import { shareUrl, shareText, networkLinks } from './share';
import { formatNumber } from './format';

const TEXT = `Le Wrapped 2026 de @perber : ${formatNumber(2372)} contributions sur GitHub. Et toi ?`;
import ShareSheet from './ShareSheet';
import WrappedPage from './WrappedPage';

const visitor = { ...fixture, scope: 'public', user: { ...fixture.user, login: 'perber' }, totals: { ...fixture.totals, contributions: 2372 } };

describe('share helpers', () => {
  test('a visitor\'s link is their own page; Hugo\'s is /wrapped/Hugo-Galley', () => {
    expect(shareUrl(visitor)).toBe('https://galleyhugo.com/wrapped/perber');
    expect(shareUrl(fixture)).toBe('https://galleyhugo.com/wrapped/Hugo-Galley');
  });

  test('the text names the account and a real number', () => {
    expect(shareText(visitor)).toBe(TEXT);
  });

  test('network links carry the address, encoded', () => {
    const links = networkLinks('https://galleyhugo.com/wrapped/perber', 'Le Wrapped & co');
    const href = (id) => links.find((l) => l.id === id).href;
    // LinkedIn opens its post editor with the text and the link already written
    expect(href('linkedin')).toBe('https://www.linkedin.com/feed/?shareActive=true&text=Le%20Wrapped%20%26%20co%20https%3A%2F%2Fgalleyhugo.com%2Fwrapped%2Fperber');
    expect(href('x')).toBe('https://x.com/intent/post?text=Le%20Wrapped%20%26%20co&url=https%3A%2F%2Fgalleyhugo.com%2Fwrapped%2Fperber');
    expect(href('whatsapp')).toBe('https://wa.me/?text=Le%20Wrapped%20%26%20co%20https%3A%2F%2Fgalleyhugo.com%2Fwrapped%2Fperber');
  });
});

describe('ShareSheet', () => {
  afterEach(() => vi.unstubAllGlobals());

  const open = (props = {}) => render(<ShareSheet data={visitor} card={null} onClose={() => {}} {...props} />);

  test('copies the link', async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    open();
    fireEvent.click(screen.getByRole('button', { name: /Copier le lien/ }));
    expect(writeText).toHaveBeenCalledWith('https://galleyhugo.com/wrapped/perber');
    expect(await screen.findByText('Lien copié')).toBeInTheDocument();
  });

  test('X shows only its logo, and keeps its name for screen readers', () => {
    open();
    const x = screen.getByRole('link', { name: 'X' });
    expect(x.textContent).toBe('');
    expect(x.querySelector('svg')).not.toBeNull();
  });

  test('offers LinkedIn, X and WhatsApp in a new tab, each with its logo', () => {
    open();
    for (const name of ['LinkedIn', 'X', 'WhatsApp']) {
      const link = screen.getByRole('link', { name });
      expect(link).toHaveAttribute('target', '_blank');
      expect(link.getAttribute('rel')).toContain('noopener');
      const logo = link.querySelector('svg path');
      expect(logo).not.toBeNull();
      expect(logo.getAttribute('d').length).toBeGreaterThan(100);
    }
  });

  test('uses the phone\'s own share menu when there is one', async () => {
    const share = vi.fn(async () => {});
    vi.stubGlobal('navigator', { ...navigator, share });
    open();
    fireEvent.click(screen.getByRole('button', { name: /Partager via/ }));
    await waitFor(() => expect(share).toHaveBeenCalledWith({
      title: 'Wrapped 2026 de @perber',
      text: TEXT,
      url: 'https://galleyhugo.com/wrapped/perber',
    }));
  });

  test('without a share menu, that button is not shown', () => {
    vi.stubGlobal('navigator', { ...navigator, share: undefined });
    open();
    expect(screen.queryByRole('button', { name: /Partager via/ })).not.toBeInTheDocument();
  });

  test('Escape closes it even when the focus left the sheet', () => {
    const onClose = vi.fn();
    open({ onClose });
    document.body.focus();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('Escape closes it', () => {
    const onClose = vi.fn();
    open({ onClose });
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});

describe('the story\'s top bar', () => {
  const renderStory = () => render(
    <MemoryRouter initialEntries={['/wrapped/Hugo-Galley']}>
      <WrappedPage data={fixture} />
    </MemoryRouter>
  );

  test('has a Share button instead of Pause and All cards', () => {
    renderStory();
    expect(screen.getByRole('button', { name: 'Partager' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Toutes les cartes' })).not.toBeInTheDocument();
  });

  test('Share opens the sheet and holds the story still', () => {
    const { container } = renderStory();
    fireEvent.click(screen.getByRole('button', { name: 'Partager' }));
    expect(screen.getByRole('dialog', { name: /Partager/ })).toBeInTheDocument();
    expect(container.querySelector('.wrapped-story')).toHaveClass('is-paused');
    // arrows do not move the story behind the sheet
    const before = container.querySelector('.ws-stage .wrapped-card').dataset.cardId;
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(container.querySelector('.ws-stage .wrapped-card').dataset.cardId).toBe(before);
  });

  test('the grid offers sharing too', () => {
    renderStory();
    fireEvent.keyDown(window, { key: 'End' });
    expect(screen.getByRole('button', { name: 'Partager mon Wrapped' })).toBeInTheDocument();
  });
});
