// Every tag the page template opens must close in the same place. A stray
// closing tag makes the browser end <main> early, so every screen (sign-in,
// Price matrix, Settings) renders below a full-height empty shell and the app
// looks blank.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const start = html.indexOf('<x-dc>');
const end = html.lastIndexOf('</x-dc>');

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

function problems(src) {
  // Drop comments and the bodies of <style>/<script>, which are not markup.
  const text = src
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const stack = [];
  const found = [];
  const re = /<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
  let m;
  while ((m = re.exec(text))) {
    const [, closing, rawName, rest] = m;
    const name = rawName.toLowerCase();
    if (!closing) {
      if (VOID.has(name) || /\/\s*$/.test(rest)) continue;
      stack.push(name);
      continue;
    }
    if (stack[stack.length - 1] === name) { stack.pop(); continue; }
    const line = text.slice(0, m.index).split('\n').length;
    found.push(`</${name}> near template line ${line} closes <${stack[stack.length - 1] || 'nothing'}>`);
    const at = stack.lastIndexOf(name);
    if (at !== -1) stack.length = at;
  }
  for (const name of stack) found.push(`<${name}> is never closed`);
  return found;
}

test('the page template has one x-dc block', () => {
  assert.ok(start !== -1 && end > start);
});

test('every tag in the page template closes where it opened', () => {
  assert.deepStrictEqual(problems(html.slice(start + '<x-dc>'.length, end)), []);
});
