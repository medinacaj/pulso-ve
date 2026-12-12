import { describe, expect, it } from 'vitest';
import { parsePagination } from '../src/lib/api/respond';

describe('public API pagination', () => {
  it.each(['', 'limit=&offset=', 'limit=no&offset=Infinity'])('uses defaults for missing or invalid values: %s', query => {
    expect(parsePagination(new URLSearchParams(query))).toEqual({ limit: 20, offset: 0 });
  });
  it('preserves valid integer limits and offsets', () => {
    expect(parsePagination(new URLSearchParams('limit=10&offset=24'))).toEqual({ limit: 10, offset: 24 });
  });
  it('normalizes fractional values before sending them to SQL', () => {
    expect(parsePagination(new URLSearchParams('limit=3.9&offset=2.8'))).toEqual({ limit: 3, offset: 2 });
  });
  it('keeps the documented limit and stays within safe integer offsets', () => {
    expect(parsePagination(new URLSearchParams('limit=900&offset=1e30'))).toEqual({
      limit: 100, offset: Number.MAX_SAFE_INTEGER,
    });
    expect(parsePagination(new URLSearchParams('limit=-3&offset=-1'))).toEqual({ limit: 1, offset: 0 });
  });
});
