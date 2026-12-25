import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { useMediaQuery, NARROW_QUERY } from '../../src/lib/media';

// jsdom's viewport is always 1024px wide, so this matches and NARROW_QUERY doesn't.
const MATCHING_QUERY = '(min-width: 901px)';

/** A matchMedia whose result can be flipped, notifying its listeners like a real one. */
function stubChangingMatchMedia(initial: boolean) {
  let matches = initial;
  const listeners = new Set<() => void>();
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      get matches() {
        return matches;
      },
      addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
    })),
  );
  return {
    listeners,
    set(next: boolean) {
      matches = next;
      listeners.forEach((listener) => listener());
    },
  };
}

describe('useMediaQuery', () => {
  it('reports a match', () => {
    expect(renderHook(() => useMediaQuery(MATCHING_QUERY)).result.current).toBe(true);
  });

  it('reports no match', () => {
    expect(renderHook(() => useMediaQuery(NARROW_QUERY)).result.current).toBe(false);
  });

  it('updates when the query starts or stops matching', () => {
    const media = stubChangingMatchMedia(false);
    const { result } = renderHook(() => useMediaQuery(NARROW_QUERY));
    act(() => media.set(true));
    expect(result.current).toBe(true);
    act(() => media.set(false));
    expect(result.current).toBe(false);
  });

  it('stops listening once unmounted', () => {
    const media = stubChangingMatchMedia(false);
    const { unmount } = renderHook(() => useMediaQuery(NARROW_QUERY));
    expect(media.listeners.size).toBe(1);
    unmount();
    expect(media.listeners.size).toBe(0);
  });

  // The app only renders in the browser, never on a server.
  describe('outside a browser', { tags: ['theoretical'] }, () => {
    it('reports no match when rendered on the server, even for a query that matches', () => {
      function Probe() {
        return useMediaQuery(MATCHING_QUERY) ? 'match' : 'no match';
      }
      expect(renderToString(<Probe />)).toBe('no match');
    });
  });
});
