// A component whose text differs, and a text that was typed in the component around it.
import { hydrate, renderToString } from 'runtime/index.ts';
import * as gen from 'runtime/generated.ts';
import { SIDE } from 'side';
const g: any = gen;
const host = (h: string) => { const d = document.createElement('div'); d.innerHTML = h; document.body.append(d); return d; };
export function main() {
  const errors: string[] = []; window.addEventListener('error', (e) => { errors.push(e.message); e.preventDefault(); });
  let date = 'Monday', server: any, browser: any;
  if (SIDE === 'before') {
    const VALUE = { kind: 'property', name: 'value', server: { attribute: 'value' }, editable: true };
    const PAGE = { chunks: ['<main><input', '>', '</main>'], holes: [VALUE, { kind: 'place' }] }, DAY = { chunks: ['<p>', '</p>'], holes: [{ kind: 'content' }] };
    const Day = { template: DAY, connect: (b: any) => { g.content(b, () => date); return {}; } };
    browser = { template: PAGE, connect: (b: any) => { g.property(b, VALUE, () => ''); g.content(b, g.instance(Day, {})); return {}; } };
    server = { view: () => ({ template: PAGE, values: ['', { template: DAY, values: [date] }] }) };
  } else {
    const opts = { attribute: 'value', editable: true };
    const Day = { view: (b: any) => g.html`<p>${g.content(b, () => date)}</p>` };
    browser = { view: (b: any) => g.html`<main><input${g.property(b, 'value', () => '', opts)}>${g.content(b, g.instance(Day, {}))}</main>` };
    server = { view: () => g.html`<main><input${g.serverProperty('value', '', opts)}>${g.serverContent(g.html`<p>${g.serverContent(date)}</p>`)}</main>` };
  }
  const h = host(renderToString(server, {})); h.querySelector('input')!.value = 'typed';
  date = 'Tuesday'; hydrate(browser, {}, h);
  return { html: h.innerHTML, typed: h.querySelector('input')!.value, errors };
}
