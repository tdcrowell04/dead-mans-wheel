// Builds the playable page: inlines engine.js, art/silas.png and the three typefaces in art/ into page.html, stamps the build, and writes ../index.html (what GitHub Pages and the artifact serve).
// The stamp is a short hash of the page itself, so any change to the engine or the page gives a new build name.
const fs = require('fs'), crypto = require('crypto');
const OUT = __dirname + '/../index.html';
function make() {
  const eng = fs.readFileSync(__dirname + '/engine.js', 'utf8').replace(/if \(typeof module[^\n]*\n?/, '');
  // the typefaces (Google Fonts, SIL Open Font License, latin subset): Alfa Slab One for titles, numbers and buttons; Besley for reading; IM Fell English Italic for what Silas says
  const font = (f) => 'data:font/woff2;base64,' + fs.readFileSync(__dirname + '/art/' + f).toString('base64');
  const art = 'data:image/png;base64,' + fs.readFileSync(__dirname + '/art/silas.png').toString('base64'); // Silas, Triston's drawing
  const html = fs.readFileSync(__dirname + '/page.html', 'utf8').replace('{{engine}}', () => eng).replace('{{silas}}', () => art)
    .replace('{{alfa}}', () => font('alfa-slab-one.woff2')).replace('{{besley}}', () => font('besley.woff2')).replace('{{fell}}', () => font('im-fell-english-italic.woff2')).replace('{{rye}}', () => font('rye.woff2'));
  const stamp = crypto.createHash('sha1').update(html).digest('hex').slice(0, 7);
  return { html: html.replace('{{build}}', stamp), stamp };
}
module.exports = { make, OUT };
if (require.main === module) { const { html, stamp } = make(); fs.writeFileSync(OUT, html); console.log('built ' + stamp + ', ' + html.length + ' bytes'); }
