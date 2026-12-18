import { describe, expect, it } from 'vitest';
import { compactDuration, formatAed, formatRelative, initials, remaining } from './format';

describe('remaining', () => {
  const now = Date.parse('2026-07-01T10:00:00Z');

  it('splits the time left before a deadline', () => {
    const left = remaining('2026-07-02T13:30:00Z', now);
    expect(left).toMatchObject({ overdue: false, days: 1, hours: 3, minutes: 30 });
    expect(compactDuration(left)).toBe('1d 3h');
  });

  it('reports overdue deadlines', () => {
    const late = remaining('2026-07-01T07:45:00Z', now);
    expect(late.overdue).toBe(true);
    expect(compactDuration(late)).toBe('2h 15m');
  });
});

describe('formatting', () => {
  it('formats dirhams without decimals in both languages', () => {
    expect(formatAed(4200, 'en')).toMatch(/4,200/);
    expect(formatAed(4200, 'ar')).toMatch(/4,200|4٬200/);
  });

  it('uses relative times', () => {
    const now = Date.parse('2026-07-01T10:00:00Z');
    expect(formatRelative('2026-07-01T09:40:00Z', 'en', now)).toBe('20 minutes ago');
    expect(formatRelative('2026-07-01T13:00:00Z', 'en', now)).toBe('in 3 hours');
  });

  it('builds initials', () => {
    expect(initials('Sara Khalid')).toBe('SK');
    expect(initials('Omar')).toBe('O');
  });
});
