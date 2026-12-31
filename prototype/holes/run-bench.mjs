import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const pw = createRequire('/workspaces/material-x/package.json')('playwright');
const fws = process.env.FWS ? process.env.FWS.split(',') : ['ours', 'lit', 'solid'], engines = process.argv[2] ? [process.argv[2]] : ['chromium', 'firefox', 'webkit'];
for (const engine of engines) {
  const b = await pw[engine].launch(), results = {};
  for (const round of [0, 1]) for (const fw of round ? [...fws].reverse() : fws) {
    const p = await b.newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const headers = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' };
    await p.route('**/*', (r) => {
      const path = new URL(r.request().url()).pathname;
      return path === '/' ? r.fulfill({ headers, contentType: 'text/html', body: '<!doctype html><meta charset=utf-8><div id=main></div><script type=module src=/' + fw + '.js></script>' })
        : r.fulfill({ headers, contentType: 'text/javascript', body: readFileSync('dist' + path) });
    });
    await p.goto(engine === 'webkit' ? 'http://bench.test/' : 'http://localhost:9999/', { waitUntil: 'commit' }); // localhost is a secure context, so the headers isolate it and timers get finer
    await p.waitForFunction('window.result', null, { timeout: 600000, polling: 500 });
    const r = await p.evaluate(() => window.result);
    if (errors.length) console.log(fw, 'errors', errors);
    const prev = results[fw];
    results[fw] = prev ? Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'number' ? Math.min(v, prev[k]) : v])) : r;
    await p.close();
  }
  await b.close();
  const ops = Object.keys(results[fws[0]]).filter((k) => typeof results[fws[0]][k] === 'number');
  console.log('\n' + engine, 'isolated', results[fws[0]].isolated, '— ms, best of two medians');
  const vs = fws.filter((f) => f !== 'solid');
  console.log('op'.padEnd(20) + fws.map((f) => f.padStart(17)).join('') + '  | /solid: ' + vs.join(', '));
  for (const op of ops) console.log(op.padEnd(20) + fws.map((f) => results[f][op].toFixed(2).padStart(17)).join('') + '  | ' + vs.map((f) => (results[f][op] / results.solid[op]).toFixed(2)).join('  '));
  const checks = new Set(fws.map((f) => results[f].check));
  console.log('same table after the same operations:', checks.size === 1 ? 'yes' : 'NO\n' + fws.map((f) => f + ': ' + results[f].check.slice(0, 300)).join('\n'));
}
