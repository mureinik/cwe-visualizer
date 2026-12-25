/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

type CoverageMetric = 'statements' | 'branches' | 'functions' | 'lines';
type CoverageThresholds = Partial<Record<CoverageMetric, number>>;

// A floor a few points under the measured baseline, to catch untested code
// landing, not to chase a number. Raise it as coverage improves. It applies
// to the total and to every file on its own.
const COVERAGE_FLOOR: CoverageThresholds = {
  statements: 90,
  branches: 78,
  functions: 90,
  lines: 92,
};

// Files under the floor, each held at its current coverage so it can't slip
// further. Only the metrics under the floor are listed; the rest use the
// floor. Raise an entry when its file's coverage rises, remove it once its file
// reaches the floor, and add one only with the maintainer's OK; the issue next
// to each one tracks bringing it up. See CONTRIBUTING.md.
const COVERAGE_EXCEPTIONS: Record<string, CoverageThresholds> = {};

/** The thresholds a file is held to: the floor, lowered by its exception if it has one. */
function fileThresholds(file: string): CoverageThresholds {
  return { ...COVERAGE_FLOOR, ...COVERAGE_EXCEPTIONS[file] };
}

// Vitest checks a file against every pattern that matches it, so an exception
// can't simply override a per-file rule for all of src/. Instead, the floor
// applies per file to everything except the exceptions, through a negated
// pattern, and each exception has a pattern of its own.
function coverageThresholds() {
  const exceptions = Object.keys(COVERAGE_EXCEPTIONS);
  const everyOtherFile = exceptions.length > 0 ? `!(${exceptions.join('|')})` : '**';
  return {
    ...COVERAGE_FLOOR,
    [everyOtherFile]: { ...COVERAGE_FLOOR, perFile: true },
    ...Object.fromEntries(exceptions.map((file) => [file, { ...fileThresholds(file), perFile: true }])),
  };
}

// The oldest browsers the site supports. README.md publishes this list with
// release dates, so change both together. It is explicit because Vite's
// default moves in major releases.
const BROWSER_TARGET = ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'];

export default defineConfig({
  plugins: [react()],
  build: { target: BROWSER_TARGET },
  test: {
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
    // Undo vi.stubGlobal, vi.stubEnv and vi.spyOn after every test, so a test
    // that forgets its own cleanup can't leak into the next one.
    unstubGlobals: true,
    unstubEnvs: true,
    restoreMocks: true,
    // Tests that guard against input that can't happen carry this tag, so
    // `npm run test:realworld` can skip them. See CONTRIBUTING.md.
    tags: [
      {
        name: 'theoretical',
        description:
          "Guards against input that can't happen: data MITRE's schema forbids, a MITRE mistake the schema can't express, or a state our own code never produces.",
      },
    ],
    coverage: {
      provider: 'v8',
      // text for the log (it shows which file missed a threshold), html for
      // browsing locally, and lcovonly for Codecov. Codecov gets LCOV, not
      // clover, since it reads clover's branch counts the wrong way round
      // and showed fully covered branches as partial (#181).
      reporter: ['text', 'html', 'lcovonly'],
      // The app only. scripts/prepare-data.ts has tests, but doesn't ship,
      // so it isn't counted.
      include: ['src/**/*.{ts,tsx}'],
      // main.tsx only mounts <App /> into the page, and cwe-data.ts holds
      // only types, so there's nothing in either to cover.
      exclude: ['src/main.tsx', 'src/lib/cwe-data.ts'],
      thresholds: coverageThresholds(),
    },
  },
});
