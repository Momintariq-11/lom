import { describe, expect, it } from 'vitest';
import { formatBasisPoints, formatKg, formatMeters, formatRs } from '../src/lib/format';

describe('Integer-safe factory formatters', () => {
  it('formats paisa cleanly into Rs with zero floats', () => {
    expect(formatRs(0)).toBe('Rs 0');
    expect(formatRs(34_000_000)).toBe('Rs 340,000');
    expect(formatRs(136_050)).toBe('Rs 1,360.50');
    expect(formatRs(-50_000)).toBe('-Rs 500');
  });

  it('formats centimetres into meters accurately', () => {
    expect(formatMeters(100_000)).toBe('1,000 m');
    expect(formatMeters(375)).toBe('3.75 m');
    expect(formatMeters(450)).toBe('4.5 m');
  });

  it('formats grams into kg and basis points into percentages', () => {
    expect(formatKg(500_000)).toBe('500 kg');
    expect(formatKg(12_250)).toBe('12.25 kg');
    expect(formatBasisPoints(1807)).toBe('18.07%');
    expect(formatBasisPoints(1111)).toBe('11.11%');
  });
});
