import { describe, expect, it } from 'vitest';
import { formatMoney, parseWholeAmount } from '../shared/money';

describe('financial amount handling', () => {
  it('keeps XAF transfer amounts as exact whole integer units', () => {
    expect(parseWholeAmount(125_000)).toBe(125_000n);
    expect(formatMoney(125_000, 'XAF')).toContain('125');
  });

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER])('rejects invalid amount %s', (amount) => {
    expect(() => parseWholeAmount(amount)).toThrow(RangeError);
  });
});
