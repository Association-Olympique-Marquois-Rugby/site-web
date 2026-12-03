/* Régénère le site en local à partir de content/site.json (facultatif) :  node tools/build.js */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const gen = require(path.join(root, 'admin', 'generator.js'));
const site = JSON.parse(fs.readFileSync(path.join(root, 'content', 'site.json'), 'utf8'));
const files = gen.build(site);
const dir = path.join(root, 'actualites');
if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (f.endsWith('.html') && !files['actualites/' + f]) fs.unlinkSync(path.join(dir, f));
for (const [p, c] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); fs.writeFileSync(path.join(root, p), c); }
fs.writeFileSync(path.join(root, 'content', 'site.json'), JSON.stringify(site, null, 2) + '\n');
console.log(Object.keys(files).length + ' pages générées');
