# CWE Visualizer

A visual explorer for the full [CWE](https://cwe.mitre.org/) (Common Weakness
Enumeration) corpus published by MITRE.

The design rationale lives in
[`docs/superpowers/specs/2026-08-23-cwe-visualizer-design.md`](docs/superpowers/specs/2026-08-23-cwe-visualizer-design.md).

## Attribution

The CWE content shown by this app is **not original work** — it is copied
verbatim from MITRE at build time and displayed as-is. Only the visualizer
itself is original.

> Copyright © The MITRE Corporation. CWE and the CWE logo are trademarks of
> The MITRE Corporation.

The app's footer carries the notice with its year range, ending in the year
of the CWE release it displays.

CWE is used under MITRE's
[Terms of Use](https://cwe.mitre.org/about/termsofuse.html). This project is
not affiliated with, sponsored by, or endorsed by MITRE, and
[cwe.mitre.org](https://cwe.mitre.org/) remains the authoritative source. See
[`NOTICE.md`](NOTICE.md) for the full attribution.

The visualizer's own source is Copyright © 2026 Allon Mureinik under the MIT
License; see [`LICENSE.md`](LICENSE.md).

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

## Releases

The site at `/` opens [`/latest/`](https://cwe-visualizer.vercel.app/latest/),
which follows development on `main`. Stable releases stay at `/vX.Y/`, and
the release switcher in the header moves between them, keeping the selected
CWE. See the Releases section of
[`CONTRIBUTING.md`](CONTRIBUTING.md#releases) for how they are cut.

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for running the project locally,
the available npm scripts, and the contribution workflow.
