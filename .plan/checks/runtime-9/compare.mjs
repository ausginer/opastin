// Times two checkouts of packages/runtime against each other, in one page and sample by sample, with the operations of ../runtime-4/speed.mjs.
// node compare.mjs <root before> <root after> [samples] [first], with both packages built in each. The same revision in both gives the noise.
// With `first`, only the operations that render new rows run, each with every sample.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const [before, after, samples = '60', only] = process.argv.slice(2);
let source = readFileSync(after + '/.plan/checks/runtime-4/speed.mjs', 'utf8');
const replace = (from, to) => { if (source.split(from).length !== 2) throw new Error('not there once: ' + from); source = source.replace(from, () => to); };
const block = source.slice(source.indexOf('  runtime: `'), source.indexOf('  harness: `'));
const old = source.slice(source.indexOf('  prototype: `'), source.indexOf('  runtime: `'));
replace(old, block.replace('  runtime: `', '  prototype: `').replaceAll('runtime(\'', 'earlier(\''));
replace('const sources = {', 'const earlier = (name) => JSON.stringify(' + JSON.stringify(before + '/packages/runtime/src/') + ' + name + ".ts");\nconst sources = {');
replace('} prototype ${', '} before ${');
replace('  runtime ${', '  after ${');
if (only === 'first') replace('of CASES) {', "of CASES.filter(([name]) => /^(?:create 1,000|append|replace|text of)/.test(name)).map((entry) => entry.with(2, 1))) {");
const path = after + '/.plan/checks/runtime-4/compare.tmp.mjs';
writeFileSync(path, source);
try { process.argv.splice(2, 9, samples, 'script'); await import(pathToFileURL(path).href); } finally { rmSync(path); }
