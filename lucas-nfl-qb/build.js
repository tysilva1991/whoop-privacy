/* Puts the whole game into one file, because people without a Claude account can only open pages made of a single file.
   Edit the files in css/ and js/, then run: node build.js [output, normally dist/index.html] */
const fs = require('fs'), path = require('path');
const at = f => path.join(__dirname, f), read = f => fs.readFileSync(at(f), 'utf8'), out = path.resolve(process.argv[2] || at('dist/index.html'));
let n = 0; const count = (f, text) => { if (/<\/(script|style)/i.test(text)) throw new Error(`${f} would end its own tag`); n++; return text.trimEnd(); };
const page = read('index.html')
  .replace(/<link rel="stylesheet" href="(css\/[^"]+)">/g, (_, f) => `<style>\n/* ${f} */\n${count(f, read(f))}\n</style>`)
  .replace(/<script src="(js\/[^"]+)"><\/script>/g, (_, f) => `<script>\n/* ---- ${f} ---- */\n${count(f, read(f))}\n</script>`);
const parts = fs.readdirSync(at('js')).length + fs.readdirSync(at('css')).length; if (n !== parts) throw new Error(`${n} of ${parts} files made it into the page`);
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, page); console.log(`${out}: ${n} files, ${Math.round(page.length / 1024)} KB`);
