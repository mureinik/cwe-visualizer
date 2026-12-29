import { describe, it, expect } from 'vitest';
import { withKeys } from '../../src/lib/keys';

const keysOf = (items: unknown[]) => withKeys(items).map(({ key }) => key);

describe('withKeys', () => {
  it('keeps the items and their order', () => {
    const items = [{ term: 'XSS' }, { term: 'CSS' }];
    expect(withKeys(items).map(({ item }) => item)).toEqual(items);
  });

  it("keeps an item's key when its position changes", () => {
    const [xss, css] = keysOf([{ term: 'XSS' }, { term: 'CSS' }]);
    expect(keysOf([{ term: 'CSS' }, { term: 'XSS' }])).toEqual([css, xss]);
  });

  // Today's data repeats no entry, but MITRE's schema doesn't require the
  // entries of a list to differ.
  it('gives repeated items distinct keys', () => {
    expect(new Set(keysOf([{ term: 'XSS' }, { term: 'XSS' }, { term: 'XSS' }])).size).toBe(3);
  });
});
