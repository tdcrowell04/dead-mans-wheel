// Builds the playable page. The page's source is three files, one per language: page.html (the shell), page.css (the styles) and page.js (the screen code).
// This joins them with engine.js, inlines art/silas.png and the four typefaces in art/, stamps the build, and writes ../index.html (what GitHub Pages and the artifact serve).
// In page.html a line that holds only /*{{styles}}*/, /*{{engine}}*/ or /*{{screen}}*/ is replaced by that file. They are comments so that a code formatter leaves them as they are.
// The stamp is a short hash of the page itself, so any change to the engine or the page gives a new build name.
import fs from 'node:fs';
import crypto from 'node:crypto';
export const OUT = import.meta.dirname + '/../index.html';
const read = (file) => fs.readFileSync(import.meta.dirname + '/' + file, 'utf8');
export function make() {
  const engine = read('engine.js').replace(/export default RB;\n?/, '');
  const parts = { styles: read('page.css'), engine: engine + '\n', screen: read('page.js') },
    put = [];
  const page = read('page.html').replace(
    /^[ \t]*\/\*\{\{(styles|engine|screen)\}\}\*\/[ \t]*\n/gm,
    (match, name) => {
      put.push(name);
      return parts[name];
    },
  );
  if (put.join() !== 'styles,engine,screen')
    throw new Error(
      'page.html must have one line each for /*{{styles}}*/, /*{{engine}}*/ and /*{{screen}}*/, in that order; found: ' +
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
  const { html, stamp } = make();
  fs.writeFileSync(OUT, html);
  console.log('built ' + stamp + ', ' + html.length + ' bytes');
}
