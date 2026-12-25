# Supported Browsers — Design

Issue: [#443][i443].

## Purpose

The site has a minimum browser version, but nobody wrote it down. Vite's
default build target sets it, `README.md` doesn't mention it, and
[`src/lib/media.ts`][media] still guards against browsers without
`window.matchMedia()`, which are far older than anything we build for.

This design publishes the minimum, pins it in the build so it can't move
unnoticed, and removes the code and tests that exist only for a missing
`matchMedia`.

## What we found

`useMediaQuery` needs `matchMedia()` and `addEventListener` on the list it
returns. Every browser we build for has had both for years:

| Browser | `matchMedia()` | `addEventListener` on its result | Vite 8's default target |
| --- | --- | --- | --- |
| Chrome | 9 | 39 | 111 |
| Edge | 12 | 16 | 111 |
| Firefox | 6 | 55 | 114 |
| Safari | 5.1 | 14 | 16.4 |

Versions are from [MDN's compatibility data][bcd]. Three more facts shape
the design:

- **The guards don't rescue old browsers.** Safari 13 has `matchMedia` but
  not `addEventListener` on its result, so it passes the guard and then
  throws.
- **The guards were for jsdom,** which had no `matchMedia` until 31.1.0.
  `main` is on 31.3.0, which has it.
- **The target covers syntax only.** Vite doesn't polyfill APIs, so an
  older browser can fail on a missing API or CSS feature even where the
  syntax parses.

## Goals

- `README.md` lists the minimum version of each supported browser and its
  release date.
- `vite.config.ts` states the same versions explicitly.
- No code or test handles a missing `matchMedia`.

## Non-goals

- Changing which browsers work today. The pinned target equals the current
  default.
- Detecting old browsers at runtime, or showing them a message.
- Testing in real browsers in CI.
- Replacing the `matchMedia` stubs that jsdom can't stand in for (see
  [Test stubs](#test-stubs)).

## Approaches

1. **Pin Vite 8's current target as an explicit list and publish it**
   (chosen by the maintainer). The README and the build agree, and a Vite
   upgrade can't change the minimum on its own.
2. **Leave the target implicit and document today's values.** Less config,
   but Vite moves its default in major releases, so the README would
   silently become wrong. Writing `'baseline-widely-available'` in the
   config has the same problem.
3. **Publish the lowest versions `matchMedia` needs** (Chrome 39,
   Safari 14). This promises browsers the build doesn't target, and
   `color-mix()` in our CSS already needs Chrome 111, Firefox 113 or
   Safari 16.2.

## Changes

### `vite.config.ts`

Set `build.target`, with a comment that ties it to the README:

```ts
// The oldest browsers the site supports. README.md publishes this list with
// release dates, so change both together. It is explicit because Vite's
// default moves in major releases.
const BROWSER_TARGET = ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'];
```

A trial build with this list was byte-identical to one with the default.

### `README.md`

Add a section before "Releases":

> ## Supported browsers
>
> | Browser | Minimum version | Released |
> | --- | --- | --- |
> | Chrome (desktop and Android) | 111 | 2023-03-07 |
> | Edge | 111 | 2023-03-13 |
> | Firefox (desktop and Android) | 114 | 2023-06-06 |
> | Safari (macOS) | 16.4 | 2023-03-27 |
> | Safari (iOS and iPadOS) | 16.4 | 2023-03-27 |
>
> These are the versions our Vite build targets (`build.target` in
> [`vite.config.ts`](../../../vite.config.ts)). Older versions and other
> browsers might also work, but we make no claim that they do.

In `README.md` itself the link is `vite.config.ts`. The dates are from
[MDN's browser data][bcd-browsers].

### `src/`

- **[`src/lib/media.ts`][media]:** remove both `typeof matchMedia` checks.
  Keep the server snapshot, which isn't about browsers.
- **[`src/lib/theme.ts`][theme]:** delete `systemTheme()`. Nothing in `src/`
  calls it; `ThemeToggle` reads the preference through `useMediaQuery`.
- **[`src/components/GraphStage.tsx`][stage]:** comment only. The
  `ResizeObserver` guard stays, because jsdom still lacks it, but the
  comment stops citing "very old browsers": every supported browser has it.

### Tests

Remove three tests, all tagged `theoretical`. **Approving this design is
the maintainer's agreement to remove them**, as
[`CONTRIBUTING.md`][contributing-tests] requires. The site loses nothing
visible.

| File | Test | Why it goes |
| --- | --- | --- |
| [`test/lib/media.test.tsx`][media-test] | returns false rather than throwing where matchMedia is unavailable | The guard is gone |
| [`test/lib/theme.test.ts`][theme-test] | reads the system preference from matchMedia | `systemTheme()` is gone |
| [`test/lib/theme.test.ts`][theme-test] | falls back to light when matchMedia is unavailable | `systemTheme()` is gone |

The server-rendering test in `media.test.tsx` stays, still tagged. The
comment above its block changes to give its own reason: the app only
renders in the browser.

### `CONTRIBUTING.md`

- **The example of a fallback only tests reach:** use jsdom's missing
  `ResizeObserver` instead of its missing `matchMedia`.
- **The worked example of a tagged block:** it is the `systemTheme` block,
  which goes. Use `a value the graph does not have` in
  `test/components/FilterBar.test.tsx`, which is also nested in its
  component's `describe`. Drop the sentence about `beforeEach`, since that
  file has none, but keep the rule about hooks and fixtures.
- **A new rule for the minimum:** `build.target` and the README's table
  change together, and raising them is a decision of its own, not a side
  effect of a Vite upgrade.

## Test stubs

The issue also asks whether jsdom's own `matchMedia` can replace our
hand-written stubs. For most of them it can't, because jsdom 31.3.0
hardcodes a top-level window's viewport at 1024×768. Setting `innerWidth`
doesn't affect its media queries, and `resizeTo()` isn't implemented, so
`(max-width: 900px)` never matches and never changes.

| Stub | Used for | Can jsdom replace it? |
| --- | --- | --- |
| `test/App.test.tsx` (two tests), `test/components/Attribution.test.tsx` | Rendering the narrow layout | No: the viewport can't be narrow |
| `stubChangingMatchMedia` in `test/lib/media.test.tsx` | A result that changes while mounted, and unsubscribing | Not for a width query. A `prefers-color-scheme` query does change when a `<meta name="color-scheme">` is added, but that relies on a side effect, and the unsubscribe test would still need a spy |
| `stubMatchMedia` in `test/lib/media.test.tsx` | A fixed result for the hook | Yes: a query that is true at 1024px, such as `(min-width: 901px)`, and one that is false |

The first two stay. `stubMatchMedia` goes, as the maintainer decided, since
it ignores the query it's given and real queries test more with less code.
Its three tests change like this, and keep their tags or lack of them:

- **"reports a match"** uses `(min-width: 901px)`, which is true at 1024px.
- **"reports no match"** uses `NARROW_QUERY`, with no stub.
- **The server-rendering test** renders `(min-width: 901px)` on the server
  and expects no match, although the same query matches in the browser. Its
  name changes to say so, since "wide layout" no longer fits the query.

## Release branches

`v1` and `v1.1` are built from their own branches with Vite 8.3.5 and set
no target of their own. This change doesn't touch them. `main`'s README
describes `main`.

## Verification

- `npm run lint && npx tsc --noEmit && npm test`, plus `npm run lint:md`.
- The suite has exactly three fewer tests. In a trial of the `src/` and
  test changes, the remaining 1,097 passed.
- `npm run test:coverage` passes, and Codecov reports no missed or partial
  lines in the change.
- The build's JS and CSS are the same with the explicit target as with the
  default, comparing the same source.
- `git grep "typeof matchMedia" -- src` finds nothing.

## Calls made in this design

These weren't discussed, so check them while reviewing:

- Android versions share the desktop rows, since Vite's `chrome` and
  `firefox` targets don't separate them.
- The README and the config are kept in step by comments and the
  `CONTRIBUTING.md` rule, not by a test.
- Dates use the ISO format.
- Older designs and plans that mention the guards are left as they are,
  since they record what was true then.

[i443]: https://github.com/mureinik/cwe-visualizer/issues/443
[bcd]: https://github.com/mdn/browser-compat-data/tree/main/api
[bcd-browsers]: https://github.com/mdn/browser-compat-data/tree/main/browsers
[media]: ../../../src/lib/media.ts
[theme]: ../../../src/lib/theme.ts
[stage]: ../../../src/components/GraphStage.tsx
[media-test]: ../../../test/lib/media.test.tsx
[theme-test]: ../../../test/lib/theme.test.ts
[contributing-tests]: ../../../CONTRIBUTING.md#real-world-and-theoretical-tests
