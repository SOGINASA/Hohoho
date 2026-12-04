import { daysUntil, formatDate, formatDateHuman } from './format-date';

const now = new Date('2026-12-20T10:00:00+05:00'); // воскресенье

describe('даты', () => {
  it('formatDate', () => {
    expect(formatDate('2026-12-25T12:00:00+05:00')).toBe('25 декабря, пт');
  });
  it('daysUntil считает календарные дни по времени группы', () => {
    expect(daysUntil('2026-12-21T00:30:00+05:00', 'Asia/Almaty', now)).toBe(1);
  });
  it('formatDateHuman', () => {
    expect(formatDateHuman('2026-12-20T20:00:00+05:00', 'Asia/Almaty', now)).toBe('сегодня');
    expect(formatDateHuman('2026-12-21T20:00:00+05:00', 'Asia/Almaty', now)).toBe('завтра');
    expect(formatDateHuman('2026-12-22T20:00:00+05:00', 'Asia/Almaty', now)).toBe('во вторник');
    expect(formatDateHuman('2026-12-26T12:00:00+05:00', 'Asia/Almaty', now)).toBe('в субботу');
    expect(formatDateHuman('2026-12-31T12:00:00+05:00', 'Asia/Almaty', now)).toBe('31 декабря, чт');
  });
});
