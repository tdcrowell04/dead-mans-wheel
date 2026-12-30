// Builds the playable page. The page's source is page.html (the shell), page.css (the styles) and the code: page.js, where it starts, the screen code in screen/, and the rules (engine.js and the files in engine/).
// This joins them: page.js and everything it imports, the rules included, are made into one script by the bundler. It inlines art/silas.png and the four typefaces in art/,
// stamps the build, and writes ../index.html (what GitHub Pages and the artifact serve).
// In page.html a line that holds only /*{{styles}}*/ or /*{{script}}*/ is replaced by that part. They are comments so that a code formatter leaves them as they are.
// The stamp is a short hash of the page itself, so any change to the engine or the page gives a new build name.
import fs from 'node:fs';
import crypto from 'node:crypto';
export const OUT = import.meta.dirname + '/../index.html';
const read = (file) => fs.readFileSync(import.meta.dirname + '/' + file, 'utf8');
// The bundler (esbuild) is the one thing a build needs installed: `npm ci` in wheel/ installs the exact version package.json names.
// Another version could write the script differently, and the build's stamp with it, so a build with the wrong one is refused.
const esbuild = await import('esbuild').catch((error) => {
  if (error.code === 'ERR_MODULE_NOT_FOUND') return null;
  throw error;
});
// what stands in the way of a build, as one line; '' when nothing does
export function missing() {
  const wanted = JSON.parse(read('../package.json')).devDependencies.esbuild;
  if (!esbuild) return 'The bundler (esbuild) is not installed. In wheel/, run: npm ci';
  if (esbuild.version !== wanted)
    return (
      'The build needs esbuild ' +
      wanted +
      ', found ' +
      esbuild.version +
      '. In wheel/, run: npm ci'
    );
  return '';
}
// The page's one script: page.js and every file it imports (the rest of the screen code, and the rules through engine.js), inside one function, so none of their names is a global.
// Nothing is shortened or renamed. `charset` keeps the strings as they are written. The working folder is set so the file names esbuild writes in its comments are the same wherever the build is run from.
function script() {
  return esbuild.buildSync({
    absWorkingDir: import.meta.dirname,
    entryPoints: ['page.js'],
    bundle: true,
    format: 'iife',
    charset: 'utf8',
    minify: false,
    write: false,
  }).outputFiles[0].text;
}
export function make() {
  if (missing()) throw new Error(missing());
  const parts = { styles: read('page.css'), script: script() },
    put = [];
  const page = read('page.html').replace(
    /^[ \t]*\/\*\{\{(styles|script)\}\}\*\/[ \t]*\n/gm,
    (match, name) => {
      put.push(name);
      return parts[name];
    },
  );
  if (put.join() !== 'styles,script')
    throw new Error(
      'page.html must have one line each for /*{{styles}}*/ and /*{{script}}*/, in that order; found: ' +
        put.join(),
    );
  // the typefaces (Google Fonts, SIL Open Font License, latin subset): Alfa Slab One for titles, numbers and buttons; Besley for reading; IM Fell English Italic for what Silas says
  const font = (file) =>
    'data:font/woff2;base64,' +
    fs.readFileSync(import.meta.dirname + '/art/' + file).toString('base64');
  const art =
    'data:image/png;base64,' +
    fs.readFileSync(import.meta.dirname + '/art/silas.png').toString('base64'); // Silas, Triston's drawing
  const html = page
    .replace('{{silas}}', () => art)
    .replace('{{alfa}}', () => font('alfa-slab-one.woff2'))
    .replace('{{besley}}', () => font('besley.woff2'))
    .replace('{{fell}}', () => font('im-fell-english-italic.woff2'))
    .replace('{{rye}}', () => font('rye.woff2'));
  const stamp = crypto.createHash('sha1').update(html).digest('hex').slice(0, 7);
  return { html: html.replace('{{build}}', stamp), stamp };
}
if (import.meta.main) {
  if (missing()) {
    console.error(missing());
    process.exit(1);
  }
  const { html, stamp } = make();
  fs.writeFileSync(OUT, html);
  console.log('built ' + stamp + ', ' + html.length + ' bytes');
}
