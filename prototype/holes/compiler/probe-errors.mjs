
import { compile } from './compile.mjs';
const cases = {
  'let instead of const': 'export function V({ a }, {}) { let x = a + 1; return <p>{x}</p>; }',
  'if before return': 'export function V({ a }, {}) { if (a) return <p />; return <p>{a}</p>; }',
  'row without key': 'export function V({}, { xs }) { return <ul>{xs.map((x) => <li>{x}</li>)}</ul>; }',
  'conditional JSX': 'export function V({}, { on }) { return <p>{on && <b>yes</b>}</p>; }',
  'const that reads nothing reactive': 'const K = 2; export function V({ a }, {}) { const two = K * 1; const b = a * two; return <p title={two}>{b}</p>; }',
};
for (const [name, src] of Object.entries(cases)) {
  try { const out = compile(src, 'V.tsx'); console.log('OK  ', name, '\n' + out.slice(out.indexOf('export function client')).split('\n').slice(0, 6).join('\n')); }
  catch (e) { console.log('ERR ', name, '->', e.message); }
}