// Repeats chosen witnesses of checks/runtime-4 in each engine, with the files of their rows.
// It takes the changes from witnesses.mjs, and builds nothing, because these tests read `src`.
// node repeat.mjs <root of a clone with built packages> [engine ...]
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const [root, ...engines] = process.argv.slice(2);
const text = readFileSync(root + '/.plan/checks/runtime-4/witnesses.mjs', 'utf8');
const start = text.indexOf('const BACKSLASH');
const WITNESSES = new Function(text.slice(start, text.indexOf('let survived')) + 'return WITNESSES;')();
const CHOSEN = [["a removed row does not end","errors"],
  ["a scope does not end the ones inside","life errors"],
  ["runtime starts when the instance is made","life"],
  ["the parent starts first","life"],
  ["the order is the one by height","life"],
  ["the count does not start again after a runtime","life"],
  ["an ended instance starts","life"],
  ["no batch around runtime","life"],
  ["runtime subscribes","life"],
  ["mount subscribes the effect around it","life"],
  ["hydrate subscribes the effect around it","life"],
  ["the effects of runtime are not captured","life"],
  ["a run has no scope","life"],
  ["the returned function runs before the removal","life"],
  ["the returned function runs twice","life"],
  ["an error is reported at once","updates"],
  ["a later runtime starts at once","updates life"],
  ["one quiet round is enough","updates"],
  ["the error of an ended owner is reported","updates"],
  ["a kept row's item is not updated","models"],
  ["a value is written at once","updates"],
  ["an element has one effect","updates"],
  ["a removed row gets the write of its value","updates"],
  ["only the first node of a group is inserted","views"],
  ["what threw does not end","mismatch errors"],
  ["the first attempt of a repair starts","mismatch"],
  ["the first attempt of the host does not end","mismatch"],
  ["a component without a root element repairs itself","mismatch"],
  ["a text is taken for the element of a component","mismatch"],
  ["a mismatch renders everything again","mismatch"],
  ["the end of the host is not compared","mismatch early-input"],
  ["the first map of elements stays","refs"],
  ["the order of the rows is not followed","refs"],
  ["the ref of a condition stays","refs"],
  ["< is not escaped","stringify-props"],
  ["a copied field follows its prop","props"],
  ["a new key keeps the component","props"],
  ["a later error goes on","errors"],
  ["an error in runtime is not reported","errors"],
  ["an error stays after a later success","updates"],
  ["a repair is not reported","mismatch"],
  ["a repair of the host is not reported","mismatch"],
  ["the events come before the last runtime","early-input"],
  ["the events do not bubble","early-input"],
  ["a dropped element gets the events","mismatch"],
  ["nothing is told at pageshow","early-input"],
  ["each pageshow counts","early-input"],
  ["the listener stays after the end","early-input"],
  ["a signal of a context is wrapped","contexts"],
  ["undefined counts as not provided","contexts"]];
for (const engine of engines.length ? engines : ['chromium', 'firefox', 'webkit']) {
  for (const [name, files] of CHOSEN) {
    const [property, , file, ...changes] = WITNESSES.find((witness) => witness[1] === name);
    const sources = new Map();
    try {
      for (const change of changes) {
        const [from, to] = Array.isArray(change) ? change : [change.from, change.to];
        const path = root + '/packages/runtime/src/' + (change.file ?? file);
        const source = readFileSync(path, 'utf8');
        if (!sources.has(path)) sources.set(path, source);
        if (source.split(from).length !== 2) throw new Error(name + ': the text to change is not there once');
        writeFileSync(path, source.replace(from, () => to));
      }
      const { stdout, stderr, status } = spawnSync('aube', ['exec', 'just', 'test', '--reporter=default', ...files.split(' ').map((f) => 'tests/' + f + '.browser.test.ts')], { cwd: root + '/packages/runtime', encoding: 'utf8', env: { ...process.env, OP_TEST_ENGINES: engine, NO_COLOR: '1' }, timeout: 120_000 });
      const rows = new Set((stdout + stderr).split('\n').filter((line) => line.startsWith(' FAIL ')));
      const ran = /Tests {2}/.test(stdout);
      console.log([engine.padEnd(8), status === 0 ? 'SURVIVED' : 'fails   ', property.replace('RD-14', 'RD-19'), name, status === null ? 'no end' : rows.size + ' rows' + (ran ? '' : ', NO TEST RAN')].join(' | '));
      if (!ran && status !== null) console.log((stdout + stderr).slice(-600));
    } finally {
      for (const [path, source] of sources) writeFileSync(path, source);
    }
  }
}
console.log('done');
