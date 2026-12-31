import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const pw = createRequire('/workspaces/material-x/package.json')('playwright');
const b = await pw.chromium.launch(), p = await b.newPage();
await p.route('**/*', (r) => { const path = new URL(r.request().url()).pathname; return path === '/' ? r.fulfill({ contentType: 'text/html', body: '<!doctype html><div id=main></div><script type=module src=/probe-update.js></script>' }) : r.fulfill({ contentType: 'text/javascript', body: readFileSync('dist' + path) }); });
await p.goto('http://localhost:9999/');
await p.waitForFunction('window.ready');
await p.evaluate(() => window.go(20));
const cdp = await p.context().newCDPSession(p);
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 50 }); await cdp.send('Profiler.start');
const per = await p.evaluate(() => window.go(300));
const { profile } = await cdp.send('Profiler.stop');
const self = new Map(), total = profile.samples.length;
const byId = new Map(profile.nodes.map((n) => [n.id, n]));
const counts = new Map(); for (const s of profile.samples) counts.set(s, (counts.get(s) ?? 0) + 1);
for (const [id, c] of counts) { const n = byId.get(id), name = (n.callFrame.functionName || '(anon)') + ':' + n.callFrame.lineNumber + ':' + n.callFrame.columnNumber; self.set(name, (self.get(name) ?? 0) + c); }
console.log('ms per update', per.toFixed(2));
for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 18)) console.log((100 * v / total).toFixed(1).padStart(5) + '%', k);
await b.close();
