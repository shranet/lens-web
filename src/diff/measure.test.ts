import { describe, expect, it } from 'vitest';
import { columnsFor } from './measure';

describe('diff', () => {
  it('ustun kengligi 80..120', () => {
    expect(columnsFor('x')).toBe(80);
    expect(columnsFor(`a\n${'x'.repeat(99)}\nb`)).toBe(100);
    expect(columnsFor('\t'.repeat(20) + 'x'.repeat(10))).toBe(91);
    expect(columnsFor('x'.repeat(500))).toBe(120);
  });
});
