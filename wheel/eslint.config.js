// What ESLint checks. It reads all of the code for two mistakes and nothing else:
//   a name that is used but never declared or imported (a forgotten import, a mistyped variable), and
//   an import that nothing uses.
// Neither stops the page from building, and the first only throws when its line runs, so nothing else catches it before a player does.
// `node test.js` runs this as one of its last checks; `npm run lint` (from wheel/) runs it alone. Layout is not checked here: Prettier owns that.
//
// A name the code takes from where it runs (the browser, Node) is listed below, by hand, for the files that use it.
// The lists are short on purpose. A browser has hundreds of globals with everyday names (`name`, `event`, `status`, `length`, `open`);
// with all of them allowed, a mistyped variable of one of those names would pass. So a name that is new to the code is added here when it is first used.

// what the screen code takes from the browser
const BROWSER = [
  'addEventListener',
  'cancelAnimationFrame',
  'clearTimeout',
  'document',
  'getComputedStyle',
  'innerHeight',
  'innerWidth',
  'localStorage',
  'location',
  'matchMedia',
  'navigator',
  'requestAnimationFrame',
  'ResizeObserver',
  'scrollX',
  'scrollY',
  'setTimeout',
  'visualViewport',
  'window',
];
// what a script takes from Node
const NODE = ['console', 'process'];
// What a script that drives the page reads inside a function it hands to the page (`page.evaluate`, `addInitScript`, `waitForFunction`).
// Such a function runs in the browser, but ESLint can only be told per file, so these names are allowed in the whole of those files.
const IN_THE_PAGE = [
  'document',
  'getComputedStyle',
  'innerWidth',
  'localStorage',
  'wheelTools',
  'window',
];

const readonly = (names) => Object.fromEntries(names.map((name) => [name, 'readonly']));

// ESLint's own rule for unused names (`no-unused-vars`) cannot be told to look at imports only, so this small rule does that.
const unusedImport = {
  meta: { type: 'problem', schema: [] },
  create: (context) => ({
    ImportDeclaration(node) {
      for (const variable of context.sourceCode.getDeclaredVariables(node))
        if (!variable.references.length)
          context.report({
            node: variable.identifiers[0],
            message: "'" + variable.name + "' is imported but never used.",
          });
    },
  }),
};

export default [
  // every .js file under wheel/ (ESLint skips node_modules by itself)
  {
    plugins: { wheel: { rules: { 'unused-import': unusedImport } } },
    rules: { 'no-undef': 'error', 'wheel/unused-import': 'error' },
  },
  // The rules (src/engine.js and src/engine/) take nothing from where they run, so no list is given to them.
  { files: ['src/page.js', 'src/screen/**'], languageOptions: { globals: readonly(BROWSER) } },
  // the artifact's handle, there only when the page is an artifact; page.js looks for it on `window` before using it
  { files: ['src/page.js'], languageOptions: { globals: readonly(['claude']) } },
  // everything that is not the game is a script run with Node
  {
    files: ['**/*.js'],
    ignores: ['src/engine.js', 'src/engine/**', 'src/page.js', 'src/screen/**'],
    languageOptions: { globals: readonly(NODE) },
  },
  {
    files: ['src/pagecheck.js', 'tools/fit/*.js'],
    languageOptions: { globals: readonly(IN_THE_PAGE) },
  },
];
