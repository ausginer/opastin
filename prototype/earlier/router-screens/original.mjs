import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs';
const req = createRequire('/workspaces/material-x/package.json');
const { Router } = await import('./out/router/Router.js'); console.log('URLPattern in Node', process.version, typeof URLPattern);
try { new Router([{ path: '/x' }], { baseURL: 'https://a.test/' }); console.log('original in Node: works'); } catch (e) { console.log('original in Node:', e.message); }
const nav = readFileSync('/tmp/claude-1000/s/146608286558/scratchpad/router/src/navigation.ts', 'utf8'); const { stripTypeScriptTypes } = await import('node:module'); 
const js = stripTypeScriptTypes(nav);
for (const x of ['chromium', 'firefox', 'webkit']) { const b = await req('playwright')[x].launch(), p = await b.newPage(); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
 await p.route('**/*', (r) => r.fulfill(r.request().url().endsWith('.js') ? { contentType: 'text/javascript', body: js } : { contentType: 'text/html', body: '<!doctype html>' })); await p.goto('http://probe.test/');
 const s = await p.evaluate(async () => { const m = await import('/navigation.js'); window.seen = []; m.addNavigationListener((path) => seen.push(path)); m.navigate('/a'); history.back(); await new Promise((r) => setTimeout(r, 200)); return { seen, url: location.pathname, URLPattern: 'URLPattern' in window, navigation: 'navigation' in window, version: navigator.userAgent.split(' ').at(-1) }; });
 console.log(x, b.version(), JSON.stringify(s), 'errors on back to the first page:', errors.join() || 'none'); await b.close(); }
