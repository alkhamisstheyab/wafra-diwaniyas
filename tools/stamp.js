// Gives app.js a version number taken from its own content, in index.html and sw.js.
// Run after every change to app.js:  npm run stamp   (a test fails if this was forgotten)
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const root = path.join(__dirname, '..');
const version = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'app.js'))).digest('hex').slice(0, 10);
const edit = (file, re, to) => {
  const p = path.join(root, file), s = fs.readFileSync(p, 'utf8');
  if (!re.test(s)) throw new Error(file + ': pattern not found');
  fs.writeFileSync(p, s.replace(re, to));
};
if (require.main === module) {
  edit('index.html', /<script src="\/app\.js(\?v=[0-9a-f]+)?"><\/script>/, `<script src="/app.js?v=${version}"></script>`);
  edit('sw.js', /const VERSION = "[^"]*";/, `const VERSION = "${version}";`);
  console.log('app.js version ' + version);
}
module.exports = { version };
