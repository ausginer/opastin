// A component outside a list, whose server showed another record. Before and now.
import { hydrate, renderToString } from 'runtime/index.ts';
import * as gen from 'runtime/generated.ts';
import { NOW } from 'side';
const g: any = gen;
const host = (h: string) => { const d = document.createElement('div'); d.innerHTML = h; document.body.append(d); return d; };
export function main() {
  const told: string[] = []; let record = { id: 1, name: 'Ann' };
  const errors: string[] = []; window.addEventListener('error', (e) => { errors.push(e.message); e.preventDefault(); });
  const note = (m: any, r: any) => { r.field.addEventListener('input', () => { told.push('note for ' + record.name + ': ' + r.field.value); }); };
  let server: any, browser: any;
  const VALUE = { kind: 'property', name: 'value', server: { attribute: 'value' }, editable: true };
  if (NOW) {
    const opts = { attribute: 'value', editable: true };
    const Form = { view: (b: any, p: any, m: any, refs: any) => g.html`<form><b>${g.content(b, () => record.name)}</b><input${g.ref(b, (e: any) => { refs.field = e; })}${g.property(b, 'value', () => '', opts)}></form>`, runtime: (_: any, m: any, r: any) => note(m, r) };
    browser = { view: (b: any) => g.html`<main>${g.content(b, g.instance(Form, {}))}</main>` };
    server = { view: () => g.html`<main>${g.serverContent(g.html`<form><b>${g.serverContent(record.name)}</b><input${g.serverRef()}${g.serverProperty('value', '', opts)}></form>`)}</main>` };
  } else {
    const FORM = { chunks: ['<form><b>', '</b><input', '', '></form>'], holes: [{ kind: 'content' }, { kind: 'ref' }, VALUE] }, MAIN = { chunks: ['<main>', '</main>'], holes: [{ kind: 'content' }] };
    const Form = { template: FORM, connect: (b: any) => { g.content(b, () => record.name); const field = g.elementRef(b); g.property(b, VALUE, () => ''); return { field }; }, runtime: (_: any, m: any, r: any) => note(m, r) };
    browser = { template: MAIN, connect: (b: any) => { g.content(b, g.instance(Form, {})); return {}; } };
    server = { view: () => ({ template: MAIN, values: [{ template: FORM, values: [record.name, undefined, ''] }] }) };
  }
  const h = host(renderToString(server, {})); const html = h.innerHTML; h.querySelector('input')!.value = 'call Ann';
  record = { id: 2, name: 'Bob' }; hydrate(browser, {}, h);
  return { html, after: h.innerHTML, field: h.querySelector('input')!.value, told, errors };
}
