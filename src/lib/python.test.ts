import { describe, expect, it } from 'vitest';
import { appendLog, elapsedMs, emptyLog, fmtDuration, fmtHours, fmtLimit, logBehind } from './python';

describe('python işlari', () => {
  it('davomiylik, muddat, rejim vaqti', () => {
    expect(fmtDuration(null)).toBe('—');
    expect(fmtDuration(700)).toBe('0.7 s');
    expect(fmtDuration(45_000)).toBe('45 s');
    expect(fmtDuration(125_000)).toBe('2 daq 5 s');
    expect(fmtDuration(3_723_000)).toBe('1 soat 2 daq');
    expect([1, 24, 168, 720].map(fmtHours)).toEqual(['1 soat', '1 kun', '1 hafta', '30 kun']);
    expect([120, 1800, 21600, 15].map(fmtLimit)).toEqual(['2 daq', '30 daq', '6 soat', '15 s']);
    expect(elapsedMs('2026-12-18T10:00:00Z', Date.parse('2026-12-18T10:02:00Z'))).toBe(120_000);
    expect(elapsedMs('2026-12-18T10:00:00Z', 0)).toBe(0);
  });

  it('log bölaklari: davomi qöşiladi, eski javob taşlanadi', () => {
    const chunk = (data: string, next: number, size: number) => ({ data, next, size, running: true, truncated: false });
    let s = appendLog(emptyLog, 0, chunk('salom\n', 6, 10));
    expect(s.text).toBe('salom\n');
    expect(logBehind(s)).toBe(true);
    expect(appendLog(s, 0, chunk('salom\n', 6, 10))).toBe(s);
    s = appendLog(s, 6, chunk('dunyo', 11, 11));
    expect(s.text).toBe('salom\ndunyo');
    expect(logBehind(s)).toBe(false);
  });
});
