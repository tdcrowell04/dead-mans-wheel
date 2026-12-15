// Builds the playable page: inlines engine.js into page.html and writes ../index.html (what GitHub Pages and the artifact serve).
const fs = require('fs');
const eng = fs.readFileSync(__dirname + '/engine.js', 'utf8').replace(/if \(typeof module[^\n]*\n?/, '');
const out = __dirname + '/../index.html';
fs.writeFileSync(out, fs.readFileSync(__dirname + '/page.html', 'utf8').replace('{{engine}}', () => eng));
console.log('built', fs.statSync(out).size);
