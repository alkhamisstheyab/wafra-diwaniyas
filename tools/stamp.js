// Gives app.js and app.css a version number taken from their own content, in index.html and sw.js.
// Run after every change to app.js or app.css:  npm run stamp   (a test fails if this was forgotten)
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const root = path.join(__dirname, '..');
const hash = buf => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 10);
const read = f => fs.readFileSync(path.join(root, f));
const versions = { js: hash(read('app.js')), css: hash(read('app.css')) };
const version = hash(versions.js + versions.css); // the service worker's version covers both
const edit = (file, re, to) => {
  const p = path.join(root, file), s = fs.readFileSync(p, 'utf8');
  if (!re.test(s)) throw new Error(file + ': pattern not found');
  fs.writeFileSync(p, s.replace(re, to));
};
if (require.main === module) {
  edit('index.html', /<script src="\/app\.js(\?v=[0-9a-f]+)?"><\/script>/, `<script src="/app.js?v=${versions.js}"></script>`);
  edit('index.html', /<link rel="stylesheet" href="\/app\.css(\?v=[0-9a-f]+)?">/, `<link rel="stylesheet" href="/app.css?v=${versions.css}">`);
  edit('sw.js', /const VERSION = "[^"]*";/, `const VERSION = "${version}";`);
  edit('sw.js', /const ASSETS = \{[^}]*\};/, `const ASSETS = { js: "${versions.js}", css: "${versions.css}" };`);
  console.log('app.js ' + versions.js + ', app.css ' + versions.css + ', service worker ' + version);
}
module.exports = { version, versions };
