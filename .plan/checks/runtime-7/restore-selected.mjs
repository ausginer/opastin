// The page of ../runtime-6/restore-package.mjs, whose select has `selected` on each option in place of `value`.
// node restore-selected.mjs <root of a built clone with candidate.diff>, one engine after another.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

let source = readFileSync(new URL('../runtime-6/restore-package.mjs', import.meta.url), 'utf8');
for (const [from, to] of [
  ["SELECT = editable('value', 'nothing')", "SELECTED = editable('selected', { attribute: 'selected' })"],
  ['<select name="select"\\${SELECT}><option>one</option><option>two</option></select>', '<select name="select"><option\\${SELECTED}>one</option><option\\${SELECTED}>two</option></select>'],
  ['m.area, undefined, m.off', "m.area, m.select === 'one', m.select === 'two', m.off"],
  ['property(block, SELECT, () => m.select.value);', "property(block, SELECTED, () => m.select.value === 'one'); property(block, SELECTED, () => m.select.value === 'two');"],
]) {
  if (source.split(from).length !== 2) throw new Error('not there once: ' + from);
  source = source.replace(from, () => to);
}
const path = process.argv[2] + '/restore-selected.tmp.mjs';
writeFileSync(path, source);
try {
  await import(pathToFileURL(path).href);
} finally {
  rmSync(path);
}
