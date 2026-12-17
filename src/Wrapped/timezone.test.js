import { localParts, withHours, timeZones } from './timezone';

describe('localParts', () => {
  test('converts to summer time in Paris', () => {
    expect(localParts('2026-07-01T21:30:00Z', 'Europe/Paris')).toEqual({ hour: 23, weekday: 2 });
  });
  test('converts to winter time in Paris', () => {
    expect(localParts('2026-01-15T21:30:00Z', 'Europe/Paris')).toEqual({ hour: 22, weekday: 3 });
  });
  test('crossing midnight also moves the weekday', () => {
    // Sunday 29 March 2026, 23:30 UTC = Monday 01:30 in Paris (summer time since 01:00 UTC)
    expect(localParts('2026-03-29T23:30:00Z', 'Europe/Paris')).toEqual({ hour: 1, weekday: 0 });
  });
  test('works west of UTC too', () => {
    expect(localParts('2026-03-29T02:30:00Z', 'America/New_York')).toEqual({ hour: 22, weekday: 5 });
  });
  test('midnight is hour 0, not 24', () => {
    expect(localParts('2026-01-15T23:00:00Z', 'Europe/Paris').hour).toBe(0);
  });
});

describe('withHours', () => {
  const data = { year: 2026, commitDates: ['2026-07-01T21:30:00Z', '2026-07-02T21:10:00Z', '2026-07-04T09:00:00Z'] };

  test('adds hours, weekdays, persona and the time zone', () => {
    const d = withHours(data, 'Europe/Paris');
    expect(d.timeZone).toBe('Europe/Paris');
    expect(d.hours[23]).toBe(2);
    expect(d.hours[11]).toBe(1);
    expect(d.hours.reduce((a, b) => a + b)).toBe(3);
    expect(d.weekdays).toEqual([0, 0, 1, 1, 0, 1, 0]);
    expect(d.persona.id).toBe('night-owl');
  });

  test('another zone gives other hours', () => {
    expect(withHours(data, 'UTC').hours[21]).toBe(2);
  });

  test('without commit dates, no hours (the card hides)', () => {
    const d = withHours({ year: 2026, commitDates: [] }, 'Europe/Paris');
    expect(d.hours).toBeUndefined();
    expect(d.persona).toBeUndefined();
  });

  test('leaves data with its own hours alone (Hugo)', () => {
    const hugo = { year: 2026, hours: [1], persona: { id: 'x' } };
    expect(withHours(hugo, 'UTC')).toBe(hugo);
  });
});

test('timeZones lists the browser zone', () => {
  const list = timeZones('Europe/Paris');
  expect(list).toContain('Europe/Paris');
  expect(list).toContain('UTC');
});
