# Supported Browsers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish the minimum browser versions, pin them as Vite's build target, and remove what exists only for a missing `matchMedia`.

**Architecture:** Mostly deletion. `useMediaQuery` calls `matchMedia` unconditionally, the unused `systemTheme()` goes, and jsdom's own `matchMedia` replaces the stub that returns a fixed result. An explicit `build.target`, equal to Vite 8's default, backs a new README table.

**Tech Stack:** TypeScript, React, Vite 8, Vitest 5 with jsdom 31.3.0.

**Spec:** [`docs/superpowers/specs/2026-12-22-browser-support-design.md`](../specs/2026-12-22-browser-support-design.md)

## Global Constraints

- Target, exactly: `['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4']`.
- The maintainer approved removing three `theoretical` tests and rewriting the three tests that use `stubMatchMedia`. No other test changes.
- Keep `stubChangingMatchMedia` and the stubs in `test/App.test.tsx` and `test/components/Attribution.test.tsx`: jsdom's viewport is always 1024px wide.
- Keep the `ResizeObserver` guard: jsdom lacks it.
- Don't edit older specs and plans.
- Run everything on Node 26. Never use `--no-verify`. No Claude session URL in commits.

## Review Focus

None. The change adds no input handling, and a browser without `matchMedia` is below the published minimum by design.

---

### Task 1: Remove the `matchMedia` fallbacks

**Files:**

- Modify: `src/lib/media.ts`, `src/lib/theme.ts`
- Modify: `src/components/GraphStage.tsx` (comment above `useStageSize`)
- Modify: `CONTRIBUTING.md` (section "Real-world and theoretical tests")
- Test: `test/lib/media.test.tsx`, `test/lib/theme.test.ts`

**Interfaces:**

- Produces: `useMediaQuery(query: string): boolean` and `NARROW_QUERY`, both unchanged. `systemTheme` no longer exists.

- [ ] **Step 1: Move the fixed-result tests to real queries.** In `test/lib/media.test.tsx`, delete `stubMatchMedia` and add:

  ```ts
  // jsdom's viewport is always 1024px wide, so this matches and NARROW_QUERY doesn't.
  const MATCHING_QUERY = '(min-width: 901px)';
  ```

  The three tests become:

  ```tsx
  it('reports a match', () => {
    expect(renderHook(() => useMediaQuery(MATCHING_QUERY)).result.current).toBe(true);
  });

  it('reports no match', () => {
    expect(renderHook(() => useMediaQuery(NARROW_QUERY)).result.current).toBe(false);
  });

  // In the 'outside a browser' block:
  it('reports no match when rendered on the server, even for a query that matches', () => {
    function Probe() {
      return useMediaQuery(MATCHING_QUERY) ? 'match' : 'no match';
    }
    expect(renderToString(<Probe />)).toBe('no match');
  });
  ```

- [ ] **Step 2: Check that they pass before `src/` changes.**

  Run: `npx vitest run test/lib/media.test.tsx`
  Expected: 6 passed.

- [ ] **Step 3: Check that each can fail.** Temporarily make `getSnapshot` in `src/lib/media.ts` return `false`, and "reports a match" fails. Return `true`, and "reports no match" fails. Make the server snapshot return `true`, and the server test fails. Undo each one.

- [ ] **Step 4: Remove the three approved tests.** Delete "returns false rather than throwing where matchMedia is unavailable" from `media.test.tsx`, and the whole `systemTheme` block, its comment and any import left unused from `theme.test.ts`. The comment above `outside a browser` becomes `// The app only renders in the browser, never on a server.`

- [ ] **Step 5: Remove the code.** Drop both `typeof matchMedia` checks from `media.ts`, keeping the server snapshot, and delete `systemTheme()` from `theme.ts`. In `GraphStage.tsx`, the comment's last sentence becomes: "Falls back to a fixed size where ResizeObserver is unavailable, which is only in jsdom: every supported browser has it."

- [ ] **Step 6: Update `CONTRIBUTING.md`.**
  - In reason 3, "like jsdom's missing `matchMedia`" becomes "like jsdom's missing `ResizeObserver`".
  - The worked example becomes the `a value the graph does not have` block in `test/components/FilterBar.test.tsx`, described as sitting inside `describe('FilterBar')`. Drop the `beforeEach` clause and keep the rule about hooks and fixtures. The code sample becomes:

    ```ts
    describe('FilterBar', () => {
      // readFilter drops values the graph doesn't have, and the panel offers only
      // the graph's own, so App never passes one.
      describe('a value the graph does not have', { tags: ['theoretical'] }, () => {
    ```

- [ ] **Step 7: Verify.**

  Run: `npm run lint && npm run lint:md && npx tsc --noEmit && npm run test:coverage`
  Expected: all pass, with 1097 tests, and `media.ts` and `theme.ts` fully covered.

  Run: `git grep -nE "typeof matchMedia|systemTheme|stubMatchMedia" -- src test CONTRIBUTING.md`
  Expected: no output.

- [ ] **Step 8: Commit** as `refactor: drop the fallbacks for a missing matchMedia`.

### Task 2: Pin and publish the supported browsers

**Files:**

- Modify: `vite.config.ts`, `README.md`, `CONTRIBUTING.md` (section "Running locally")

- [ ] **Step 1: Build with the default target.** Run `npx vite build --outDir <scratch>/default` with a scratch directory outside the repo. It needs `public/data/`; run `npm run prepare-data` if that's missing.

- [ ] **Step 2: Pin the target.** Add this above `export default defineConfig` in `vite.config.ts`, and set `build: { target: BROWSER_TARGET }`:

  ```ts
  // The oldest browsers the site supports. README.md publishes this list with
  // release dates, so change both together. It is explicit because Vite's
  // default moves in major releases.
  const BROWSER_TARGET = ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'];
  ```

- [ ] **Step 3: Check that the output is unchanged.** Build again into `<scratch>/pinned`.

  Run: `diff -r <scratch>/default <scratch>/pinned`
  Expected: no output.

- [ ] **Step 4: Publish the list.** Add this to `README.md`, before "Releases":

  ```markdown
  ## Supported browsers

  | Browser | Minimum version | Released |
  | --- | --- | --- |
  | Chrome (desktop and Android) | 111 | 2023-03-07 |
  | Edge | 111 | 2023-03-13 |
  | Firefox (desktop and Android) | 114 | 2023-06-06 |
  | Safari (macOS) | 16.4 | 2023-03-27 |
  | Safari (iOS and iPadOS) | 16.4 | 2023-03-27 |

  These are the versions our Vite build targets (`build.target` in
  [`vite.config.ts`](vite.config.ts)). Older versions and other browsers might
  also work, but we make no claim that they do.
  ```

- [ ] **Step 5: Document the rule.** Add this to `CONTRIBUTING.md`, after the paragraph about `@types/node`:

  ```markdown
  The minimum browser versions are `build.target` in `vite.config.ts`, and
  [`README.md`](README.md#supported-browsers) lists them with their release
  dates. Change both together. Raising them is a decision of its own, not a
  side effect of upgrading Vite, whose default target moves in major releases.
  Vite converts only syntax, so check that every browser on the list has any
  web API or CSS feature you start using.
  ```

- [ ] **Step 6: Verify.**

  Run: `npm run lint && npm run lint:md && npx tsc --noEmit && npm test`
  Expected: all pass, with 1097 tests.

- [ ] **Step 7: Commit** as `docs: publish the supported browsers and pin the build target`.

### Task 3: Finish the PR

- [ ] **Step 1:** Check that [#455](https://github.com/mureinik/cwe-visualizer/pull/455) is still open, then push.
- [ ] **Step 2:** Update its description: the work is no longer only a design, and `stubMatchMedia` is replaced by real queries. Keep the bare `Closes #443`.
- [ ] **Step 3:** Wait for CI and read the Codecov comment. Every check passes, and no changed line is missed or partial.
- [ ] **Step 4:** Mark it ready with `gh pr ready 455`. Don't merge it.
