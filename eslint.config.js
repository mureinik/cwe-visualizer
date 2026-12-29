import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import reactX from 'eslint-plugin-react-x';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import nodePlugin from 'eslint-plugin-n';
import stylistic from '@stylistic/eslint-plugin';
import yml from 'eslint-plugin-yml';
import jsonc from 'eslint-plugin-jsonc';
import html from '@html-eslint/eslint-plugin';
import tseslint from 'typescript-eslint';

// The app must never contact MITRE (or anything else) at runtime: it reads
// only the prebuilt JSON under /data/, which scripts/prepare-data.ts fetches
// at build time. See CLAUDE.md.
const NO_RUNTIME_NETWORK =
  'The app must never contact MITRE at runtime; it may only fetch the prebuilt ' +
  "'/data/...' JSON, as a string literal or as `${import.meta.env.BASE_URL}data/...`. " +
  'Fetch data at build time in scripts/prepare-data.ts.';

// The two shapes of fetch argument src/ may use. \u002F is '/': esquery ends
// a regex at the first bare slash.
const DATA_LITERAL = "[arguments.0.type='Literal'][arguments.0.value=/^\\u002Fdata\\u002F/]";
// `${import.meta.env.BASE_URL}data/...`, with nothing else interpolated.
// BASE_URL is Vite's base path, fixed at build time, so this is the same
// prebuilt data for an app served from somewhere other than the domain root.
const BASE_URL_TEMPLATE =
  "[arguments.0.type='TemplateLiteral']" +
  '[arguments.0.expressions.length=1]' +
  "[arguments.0.quasis.0.value.raw='']" +
  '[arguments.0.quasis.1.value.raw=/^data\\u002F/]' +
  "[arguments.0.expressions.0.type='MemberExpression']" +
  '[arguments.0.expressions.0.computed=false]' +
  "[arguments.0.expressions.0.property.name='BASE_URL']" +
  '[arguments.0.expressions.0.object.computed=false]' +
  "[arguments.0.expressions.0.object.property.name='env']" +
  "[arguments.0.expressions.0.object.object.meta.name='import']";

// eslint-plugin-jsonc's presets check JSON's syntax but leave its layout alone.
const JSON_LAYOUT = {
  'jsonc/indent': ['error', 2],
  'jsonc/key-spacing': 'error',
  'jsonc/comma-style': 'error',
  'jsonc/object-curly-spacing': ['error', 'always'],
  'jsonc/array-bracket-spacing': 'error',
  'jsonc/object-curly-newline': ['error', { consistent: true }],
  'jsonc/array-bracket-newline': ['error', 'consistent'],
};

// Type-aware linting for the TypeScript that tsconfig.json covers.
const typeChecked = [
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  // From the strict set, not the recommended one: flags calls to APIs marked
  // @deprecated, in our code or in React, the DOM and other libraries' types.
  { rules: { '@typescript-eslint/no-deprecated': 'error' } },
  // Also strict: flags members of an inline object type, such as a component's
  // props, that the destructuring beside it never uses. It doesn't look inside
  // named types.
  { rules: { '@typescript-eslint/no-unused-destructure-type-properties': 'error' } },
  // In neither set: flags `any` operands of arithmetic, bitwise and relational
  // operators, but not of + or ===.
  { rules: { '@typescript-eslint/no-unsafe-operand': 'error' } },
];

// react-x reimplements some of react-hooks' rules. Keep React's own versions
// and turn off the copies, so a violation is reported once.
const REACT_HOOKS_COPIES = Object.fromEntries(
  Object.keys(reactHooks.configs.recommended.rules)
    .map((name) => name.replace('react-hooks/', 'react-x/'))
    .filter((name) => name in reactX.configs['recommended-type-checked'].rules)
    .map((name) => [name, 'off']),
);

const projectService = {
  parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
};

export default tseslint.config(
  // Dot-directories hold local tools' state (.claude, .serena, ...), except
  // .github, which is ours.
  { ignores: ['dist', 'public/data', 'coverage', '.*/', '!.github/'] },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [...typeChecked, jsxA11y.configs.recommended, reactX.configs['recommended-type-checked']],
    languageOptions: {
      ...projectService,
      ecmaVersion: 2025,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...REACT_HOOKS_COPIES,
      // In no recommended preset. no-unused-props also looks inside named
      // types, which no-unused-destructure-type-properties doesn't.
      'react-x/no-unused-props': 'error',
      'react-x/no-unused-state': 'error',
      'react-refresh/only-export-components': ['error', { allowConstantExport: true }],
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression:matches([callee.name='fetch'], [callee.property.name='fetch'])" +
            `:not(${DATA_LITERAL}, ${BASE_URL_TEMPLATE})`,
          message: NO_RUNTIME_NETWORK,
        },
        {
          selector: 'NewExpression[callee.name=/^(XMLHttpRequest|WebSocket|EventSource)$/]',
          message: NO_RUNTIME_NETWORK,
        },
        {
          selector: "CallExpression[callee.property.name='sendBeacon']",
          message: NO_RUNTIME_NETWORK,
        },
      ],
    },
  },
  {
    // Backend Node.js code: prepare-data.ts, the CI helpers in
    // .github/scripts/, and any future scripts of either kind. Not applied to src/** (browser code, never runs under Node) or to
    // *.config.{js,ts} (tooling config — its imports are devDependencies,
    // which eslint-plugin-n's unpublished-import rules would misflag).
    files: ['scripts/**/*.ts', '.github/scripts/**/*.ts'],
    extends: [...typeChecked, nodePlugin.configs['flat/recommended-module']],
    languageOptions: {
      ...projectService,
      ecmaVersion: 2025,
      sourceType: 'module',
      globals: globals.node,
    },
  },
  {
    files: ['*.config.js'],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 2025,
      sourceType: 'module',
      globals: globals.node,
    },
  },
  {
    // vite.config.ts also defines the coverage thresholds, with types, so it
    // needs the TypeScript parser. It's in tsconfig.json, so it gets the same
    // type-aware rules as the rest of the TypeScript.
    files: ['*.config.ts'],
    extends: typeChecked,
    languageOptions: {
      ...projectService,
      ecmaVersion: 2025,
      sourceType: 'module',
      globals: globals.node,
    },
  },
  {
    files: ['test/**/*.{ts,tsx}'],
    extends: typeChecked,
    languageOptions: {
      ...projectService,
      ecmaVersion: 2025,
      sourceType: 'module',
      globals: { ...globals.node, ...globals.browser },
    },
  },
  // Formatting. Nothing else enforces it, so it's ESLint's job, for every
  // file type ESLint can parse. CSS is the exception, formatted by Stylelint
  // (see .stylelintrc.json). The options match the style the code already had.
  {
    files: ['**/*.{js,mjs,cjs,ts,tsx}'],
    extends: [
      stylistic.configs.customize({
        indent: 2,
        quotes: 'single',
        semi: true,
        jsx: true,
        arrowParens: true,
        braceStyle: '1tbs',
        commaDangle: 'always-multiline',
      }),
    ],
    rules: {
      // Every if, else, for, while and do gets a braced body, so adding a
      // second statement can't silently leave it outside.
      curly: ['error', 'all'],
      // Quote a key only when it must be, and always quote numeric ones
      // (CWE ids like '79').
      '@stylistic/quote-props': ['error', 'as-needed', { numbers: true }],
      '@stylistic/quotes': ['error', 'single', { avoidEscape: true }],
      // Break after a binary operator, but before the ternary's ? and : and a
      // union's leading |.
      '@stylistic/operator-linebreak': ['error', 'after', { overrides: { '?': 'before', ':': 'before', '|': 'before', '&': 'before' } }],
      // Both would force JSX the code writes on one line (`cond ? (`, text
      // next to an expression) onto several, for no gain in readability.
      '@stylistic/multiline-ternary': 'off',
      '@stylistic/jsx-one-expression-per-line': 'off',
    },
  },
  {
    files: ['**/*.{yml,yaml}'],
    extends: [yml.configs['flat/standard']],
    rules: {
      // GitHub Actions spells an event with no settings as `push:`.
      'yml/no-empty-mapping-value': 'off',
    },
  },
  {
    files: ['**/*.html'],
    extends: [html.configs['flat/recommended']],
    rules: {
      '@html-eslint/indent': ['error', 2],
    },
  },
  {
    // package-lock.json is npm's to format.
    files: ['**/*.json'],
    ignores: ['package-lock.json'],
    extends: [jsonc.configs['flat/recommended-with-json']],
    rules: JSON_LAYOUT,
  },
  {
    // tsconfig.json allows comments, like any .jsonc file.
    files: ['**/*.jsonc', 'tsconfig.json'],
    extends: [jsonc.configs['flat/recommended-with-jsonc']],
    rules: JSON_LAYOUT,
  },
);
