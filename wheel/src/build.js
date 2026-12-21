// Builds the playable page: inlines engine.js and art/silas.png into page.html, stamps the build, and writes ../index.html (what GitHub Pages and the artifact serve).
// The stamp is a short hash of the page itself, so any change to the engine or the page gives a new build name.
const fs = require('fs'), crypto = require('crypto');
const OUT = __dirname + '/../index.html';
function make() {
  const eng = fs.readFileSync(__dirname + '/engine.js', 'utf8').replace(/if \(typeof module[^\n]*\n?/, '');
  const art = 'data:image/png;base64,' + fs.readFileSync(__dirname + '/art/silas.png').toString('base64'); // Silas's portrait, from Triston's first game
  const html = fs.readFileSync(__dirname + '/page.html', 'utf8').replace('{{engine}}', () => eng).replace('{{silas}}', () => art);
  const stamp = crypto.createHash('sha1').update(html).digest('hex').slice(0, 7);
  return { html: html.replace('{{build}}', stamp), stamp };
}
module.exports = { make, OUT };
if (require.main === module) { const { html, stamp } = make(); fs.writeFileSync(OUT, html); console.log('built ' + stamp + ', ' + html.length + ' bytes'); }
