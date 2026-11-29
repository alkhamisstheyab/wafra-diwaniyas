// Gives every script (js/*.js) and app.css a version number taken from its own content, in index.html and sw.js.
// Run after every change to a file in js/ or to app.css:  npm run stamp   (a test fails if this was forgotten)
// The scripts run in the order of their file names (01-, 02-, …) and share one scope, like one file.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const root = path.join(__dirname, '..');
const hash = buf => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 10);
const read = f => fs.readFileSync(path.join(root, f));
const scripts = fs.readdirSync(path.join(root, 'js')).filter(f => /^\d\d-[\w-]+\.js$/.test(f)).sort()
  .map(f => '/js/' + f + '?v=' + hash(read('js/' + f)));
const css = '/app.css?v=' + hash(read('app.css'));
const version = hash(scripts.join() + css); // the service worker's version covers them all
const edit = (file, re, to) => {
  const p = path.join(root, file), s = fs.readFileSync(p, 'utf8');
  if (!re.test(s)) throw new Error(file + ': pattern not found');
  fs.writeFileSync(p, s.replace(re, to));
};
const block = '<!-- scripts: written by npm run stamp -->\n' + scripts.map(s => `<script src="${s}"></script>`).join('\n') + '\n<!-- /scripts -->';
if (require.main === module) {
  edit('index.html', /<!-- scripts: written by npm run stamp -->[\s\S]*?<!-- \/scripts -->|<script src="\/app\.js(\?v=[0-9a-f]+)?"><\/script>/, block);
  edit('index.html', /<link rel="stylesheet" href="\/app\.css(\?v=[0-9a-f]+)?">/, `<link rel="stylesheet" href="${css}">`);
  edit('sw.js', /const VERSION = "[^"]*";/, `const VERSION = "${version}";`);
  edit('sw.js', /const ASSETS = [^;]*;/, `const ASSETS = ${JSON.stringify([css].concat(scripts))};`);
  console.log(scripts.length + ' scripts, service worker ' + version);
}
module.exports = { version, scripts, css, block };
