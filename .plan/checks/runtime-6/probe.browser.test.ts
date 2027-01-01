// Probes of the feature proof of #6. It goes beside the tests of packages/runtime, and
// its lines that start with READ are the result.
import { asyncComputed, effect as engineEffect } from '@preact/signals-core';
import { afterEach, it } from 'vitest';
import { attribute, content, elementRef, fragment, instance, list, property, renderComponent, type PropertyHole } from '../src/generated.ts';
import { effect, hydrate, mount, renderToString } from '../src/index.ts';
import { batch, signal } from '../src/signals.ts';
import { attributeHole, CONTENT, define, html, ONLY_PLACE, PLACE, REF, toBrowser, toServer, VALUE, type Compiled } from './support/define.ts';
import { createHost, readHtml, renderFresh, watchErrors, WAYS } from './support/page.ts';

afterEach(() => { document.body.replaceChildren(); });
const say = (...parts: readonly unknown[]): void => {
  console.log(['READ', ...parts.map((part) => (typeof part === 'string' ? part : JSON.stringify(part)))].join(' '));
};
const P = html`<p>${CONTENT}</p>`;
const fail = (message: string): never => { throw new Error(message); };

type Item = Readonly<{ id: number }>;
type Names = Readonly<Record<number, { title: string }>>;

// The link of repo:RD-3. view: ({ items }, { names }) => items.map((i) => <p key={i.id}>{names[i.id].title}</p>)
it.each(WAYS.flatMap(([way, render]) => [[way, render, true], [way, render, false]] as const))('a new row that reads a linked field, %s, %s, items first %s', (way, render, isItemsFirst) => {
  const errors = watchErrors();
  const items = signal<readonly Item[]>([{ id: 1 }]);
  const names = signal<Names>({ 1: { title: 'one' } });
  const child = define<{ items: readonly Item[]; names: Names }, { names: Names }>({
    template: html`<div>${CONTENT}</div>`,
    init: (props) => ({ names: props.names }),
    view: (props, model) => [props.items.map(({ id }) => ({ template: P, values: [model.names[id]!.title] }))],
    connect(block, props, model) {
      list(block, () => props.items.value, ({ id }) => id, (item) => fragment(P, (row) => {
        content(row, () => model.names.value[item.value.id]!.title);
      }));
    },
    runtime(props, model) {
      effect(() => { model.names.value = props.names.value; });
    },
  });
  const page = define({
    template: ONLY_PLACE,
    view: (_, __, use) => [renderComponent(toServer(child), { items: items.value, names: names.value }, use)],
    connect(block) {
      content(block, instance(toBrowser(child), { items: () => items.value, names: () => names.value }));
    },
  });
  const { host } = render(page, {});
  batch(() => {
    const writes = [() => { items.value = [{ id: 1 }, { id: 2 }]; }, () => { names.value = { 1: { title: 'one' }, 2: { title: 'two' } }; }];
    for (const write of isItemsFirst ? writes : writes.toReversed()) write();
  });
  const atOnce = readHtml(host);
  names.value = { ...names.value };
  say('linked field, new row,', way, isItemsFirst ? 'items written first:' : 'names written first:', atOnce, '| after another write of names', readHtml(host), '| server', renderToString(page.server, {}), '| errors', errors);
});

// One signal and one effect of the same component: open sets what the branch shows.
it.each(WAYS)('a new branch that reads what an effect sets, %s', (way, render) => {
  const errors = watchErrors();
  const open = signal(0);
  const details = signal<Readonly<Record<number, string>>>({});
  const page = define({
    template: html`<main>${PLACE}</main>`,
    view: () => [open.value > 0 && { template: P, values: [details.value[open.value]!.toUpperCase()] }],
    connect(block) {
      const shown = fragment(P, (inner) => { content(inner, () => details.value[open.value]!.toUpperCase()); });
      content(block, () => open.value > 0 && shown);
    },
    runtime() {
      effect(() => { details.value = { [open.value]: 'details ' + open.value }; });
    },
  });
  const { host } = render(page, {});
  open.value = 1;
  say('new branch,', way + ':', readHtml(host), '| server', renderToString(page.server, {}), '| errors', errors);
  open.value = 2;
  say('  then open = 2:', readHtml(host), '| server', renderToString(page.server, {}), '| errors', errors);
});

it('an error in init after a repair', () => {
  const errors = watchErrors();
  const first = define({ template: P, view: () => ['new'], connect(block) { content(block, 'new'); } });
  const second = define({ template: P, init: () => fail('init'), view: () => ['b'], connect() {} });
  const page = define({
    template: html`<main>${PLACE}${PLACE}</main>`,
    view: () => [],
    connect(block) { content(block, instance(toBrowser(first), {})); content(block, instance(toBrowser(second), {})); },
  });
  const host = createHost('<main><p>old</p><p>b</p></main>');
  const element = host.querySelector('p')!;
  let thrown = '';
  try { hydrate(page.browser, {}, host); } catch (error) { thrown = String(error); }
  say('repair, then an error in init: thrown', thrown, '| host', readHtml(host), '| first element stays', element.isConnected, '| errors', errors);
});

it('an error of an effect that runs again in the same update', () => {
  const errors = watchErrors();
  const field = signal<string | null>(null);
  const child = define({ template: P, view: () => [], connect(block) { content(block, 'a'); }, runtime() {
    effect(() => { if (field.value === null) fail('effect'); });
    field.value = 'x';
  } });
  renderFresh(child, {});
  say('effect fails, then its signal changes in the same runtime: errors', errors);
  const shown = signal(true);
  const bad = signal(false);
  const inner = define({ template: P, view: () => [], connect(block) { content(block, 'a'); }, runtime() { effect(() => { if (bad.value) fail('effect of a removed instance'); }); } });
  renderFresh(define({ template: ONLY_PLACE, view: () => [], connect(block) { const use = instance(toBrowser(inner), {}); content(block, () => shown.value && use); } }), {});
  batch(() => { shown.value = false; bad.value = true; });
  say('effect of an instance that the same batch removes: errors', errors);
});

const SELECT: PropertyHole = { kind: 'property', name: 'value', server: 'nothing', editable: true };
it.each(WAYS)('a select with options from a list, %s', (way, render) => {
  const value = signal('b');
  const names = signal(['a', 'b']);
  const option = html`<option${attributeHole('value')}>${CONTENT}</option>`;
  const page = define({
    template: html`<select${SELECT}>${CONTENT}</select>`,
    view: () => [undefined, names.value.map((name) => ({ template: option, values: [name, name] }))],
    connect(block) {
      property(block, SELECT, () => value.value);
      list(block, () => names.value, (name) => name, (name) => fragment(option, (row) => { attribute(row, 'value', () => name.value); content(row, () => name.value); }));
    },
  });
  const { host } = render(page, {});
  const select = host.querySelector('select')!;
  const first = select.value;
  batch(() => { names.value = ['a', 'b', 'c']; value.value = 'c'; });
  say('select,', way + ': first', first, '(model b), after an update', select.value, '(model c)');
});

it.each(WAYS)('a select, its listener and the first pageshow, %s', (way, render) => {
  const value = signal('b');
  const option = html`<option${attributeHole('value')}>${CONTENT}</option>`;
  const names = signal<readonly string[]>(['a', 'b']);
  const page = define<{}, {}, { select: HTMLSelectElement }>({
    template: html`<select${REF}${SELECT}>${CONTENT}</select>`,
    view: () => [undefined, undefined, names.value.map((name) => ({ template: option, values: [name, name] }))],
    connect(block) {
      const select = elementRef(block) as HTMLSelectElement;
      property(block, SELECT, () => value.value);
      list(block, () => names.value, (name) => name, (name) => fragment(option, (row) => { attribute(row, 'value', () => name.value); content(row, () => name.value); }));
      return { select };
    },
    runtime(_, __, { select }) { select.addEventListener('change', () => { value.value = select.value; }); },
  });
  const { host } = render(page, {});
  window.dispatchEvent(new PageTransitionEvent('pageshow'));
  say('select with a listener,', way + ': model b, after the first pageshow the model is', value.value, 'and the select shows', host.querySelector('select')!.value);
});

it.each(WAYS)('a select whose options come later, %s', (way, render) => {
  const names = signal<readonly string[]>([]);
  const option = html`<option${attributeHole('value')}>${CONTENT}</option>`;
  const page = define({
    template: html`<select${SELECT}>${CONTENT}</select>`,
    view: () => [undefined, names.value.map((name) => ({ template: option, values: [name, name] }))],
    connect(block) {
      property(block, SELECT, () => 'b');
      list(block, () => names.value, (name) => name, (name) => fragment(option, (row) => { attribute(row, 'value', () => name.value); content(row, () => name.value); }));
    },
  });
  const { host } = render(page, {});
  names.value = ['a', 'b'];
  const host2 = createHost(renderToString(page.server, {}));
  hydrate(page.browser, {}, host2);
  say('select, options come later,', way + ': shows', host.querySelector('select')!.value, '(model b), and the server\'s HTML for the same state, hydrated,', host2.querySelector('select')!.value);
});

it('hydrate inside an effect, with a field that the user changed', () => {
  const count = signal(0);
  const other = signal('');
  const page = define<{}, {}, { field: HTMLInputElement }>({
    template: html`<input${REF}${VALUE}>`, view: () => [undefined, 'a'],
    connect(block) { const field = elementRef(block) as HTMLInputElement; property(block, VALUE, () => 'a'); return { field }; },
    runtime(_, __, { field }) { field.addEventListener('input', () => { other.value = field.value + count.value; }); },
  });
  const host = createHost(renderToString(page.server, {}));
  host.querySelector('input')!.value = 'typed';
  let runs = 0;
  let end = () => {};
  const stop = engineEffect(() => { runs += 1; if (runs < 3) end = hydrate(page.browser, {}, host); });
  count.value = 1;
  say('hydrate in an effect of the application: the effect ran', runs, 'times after a signal changed that only the input listener reads');
  stop(); end();
});

it('a changed field whose component an earlier runtime removes', () => {
  const shown = signal(true);
  const log: string[] = [];
  const field = define<{}, {}, { field: HTMLInputElement }>({
    template: html`<input${REF}${VALUE}>`, view: () => [undefined, 'a'],
    connect(block) { const element = elementRef(block) as HTMLInputElement; property(block, VALUE, () => 'a'); return { field: element }; },
    runtime(_, __, refs) { refs.field.addEventListener('input', () => log.push('input, connected ' + refs.field.isConnected)); return () => { log.push('ended'); }; },
  });
  const page = define({
    template: html`<main>${PLACE}</main>`,
    view: (_, __, use) => [shown.value && renderComponent(toServer(field), {}, use)],
    connect(block) { const use = instance(toBrowser(field), {}); content(block, () => shown.value && use); },
    runtime() { shown.value = false; },
  });
  const host = createHost(renderToString(page.server, {}));
  host.querySelector('input')!.value = 'typed';
  hydrate(page.browser, {}, host);
  say('a changed field that a runtime removes:', log);
});

it('the README reader after a failure', async () => {
  const id = signal('bad');
  const loads: Array<{ resolve(text: string): void; reject(): void }> = [];
  const reader = define<{ id: string }, { text: string | null; failed: boolean }>({
    template: html`<main>${PLACE}${PLACE}</main>`, init: () => ({ text: null, failed: false }), view: () => [],
    connect(block, _, { text, failed }) {
      const failure = fragment(html`<p>The text can't be read</p>`, () => {});
      const shown = fragment(P, (inner) => { content(inner, () => text.value); });
      const loading = fragment(html`<p>Loading</p>`, () => {});
      content(block, () => failed.value && failure); content(block, () => (text.value ? shown : loading));
    },
    runtime(props, { text, failed }) {
      effect(() => {
        const loading = new AbortController();
        void props.id.value;
        new Promise<string>((resolve, reject) => { loads.push({ resolve, reject }); }).then(
          (value) => { if (!loading.signal.aborted) text.value = value; },
          () => { failed.value = !loading.signal.aborted; },
        );
        return () => { loading.abort(); };
      });
    },
  });
  const { host } = renderFresh(define({ template: ONLY_PLACE, view: () => [], connect(block) { content(block, instance(toBrowser(reader), { id: () => id.value })); } }), {});
  const wait = () => new Promise((done) => { setTimeout(done); });
  loads[0]!.reject(); await wait();
  id.value = 'good'; loads[1]!.resolve('Aamu'); await wait();
  say('the example of the README, a failed load and then a good one:', readHtml(host));
});

it('asyncComputed and effects inside an effect', () => {
  const source = signal(0); const other = signal(0); let runs = 0;
  const end = effect(() => { void source.value; engineEffect(() => { void other.value; runs += 1; }); asyncComputed(async () => { void other.value; runs += 10; return 1; }); });
  source.value = 1; runs = 0; other.value = 1;
  const alive = runs; end(); runs = 0; other.value = 2;
  say('effects of the engine inside an effect: alive adds', alive, '(11 is right), after the end', runs);
});

it('one item of 1000 changes', () => {
  type T = Readonly<{ id: number; text: string }>;
  const rows = signal<readonly T[]>(Array.from({ length: 1000 }, (_, id) => ({ id, text: 'a' })));
  let computed = 0;
  const { host } = renderFresh(define({ template: html`<div>${CONTENT}</div>`, view: () => [], connect(block) {
    list(block, () => rows.value, ({ id }) => id, (item) => fragment(P, (row) => { content(row, () => { computed += 1; return item.value.text; }); }));
  } }), {});
  const observer = new MutationObserver(() => {});
  observer.observe(host, { childList: true, characterData: true, attributes: true, subtree: true });
  computed = 0;
  rows.value = rows.value.map((row) => (row.id === 500 ? { ...row, text: 'b' } : row));
  say('one of 1000 items changes:', observer.takeRecords().length, 'mutations,', computed, 'expressions');
});

it('a server with a row less, and a row more', () => {
  const errors = watchErrors();
  const row = define<{ name: string }>({ template: html`<li>${CONTENT}</li>`, view: ({ name }) => [name], connect(block, { name }) { content(block, () => name.value); } });
  const page = define({ template: html`<ul>${CONTENT}</ul>`, view: () => [], connect(block) { list(block, () => ['a', 'b', 'c'], (name) => name, (name) => instance(toBrowser(row), { name: () => name.value })); } });
  for (const found of ['<ul><li>a</li><li>c</li></ul>', '<ul><li>a</li><li>x</li><li>b</li><li>c</li></ul>', '<ul><li>b</li><li>a</li><li>c</li></ul>', '<ul></ul>', '<ul><b>a</b><li>b</li><li>c</li></ul>']) {
    const host = createHost(found); const before = errors.length;
    hydrate(page.browser, {}, host);
    say('server has', found, '->', readHtml(host), errors.length - before, 'errors');
  }
});

// The three ways in which generated code can write a select: value without HTML, value as an attribute, selected on each option.
it.each([['value, server nothing', SELECT], ['value, server attribute', { ...SELECT, server: { attribute: 'value' } }], ['selected of each option', null]] as const)('a select before hydration, %s', (name, hole) => {
  const SELECTED: PropertyHole = { kind: 'property', name: 'selected', server: { attribute: 'selected' }, editable: true };
  const option = hole ? html`<option${attributeHole('value')}>${CONTENT}</option>` : html`<option${attributeHole('value')}${SELECTED}>${CONTENT}</option>`;
  const names = ['a', 'b', 'c'];
  for (const way of ['fresh', 'hydrated', 'hydrated after the user chose c'] as const) {
    const value = signal('b');
    const page = define<{}, {}, { select: HTMLSelectElement }>({
      template: hole ? html`<select${REF}${hole}>${CONTENT}</select>` : html`<select${REF}>${CONTENT}</select>`,
      view: () => [undefined, ...(hole ? [value.value] : []), names.map((item) => ({ template: option, values: hole ? [item, item] : [item, item === value.value, item] }))],
      connect(block) {
        const select = elementRef(block) as HTMLSelectElement;
        if (hole) property(block, hole, () => value.value);
        list(block, () => names, (item) => item, (item) => fragment(option, (row) => {
          attribute(row, 'value', () => item.value);
          if (!hole) property(row, SELECTED, () => item.value === value.value);
          content(row, () => item.value);
        }));
        return { select };
      },
      runtime(_, __, { select }) { select.addEventListener('change', () => { value.value = select.value; }); },
    });
    const host = createHost(way === 'fresh' ? '' : renderToString(page.server, {}));
    if (way === 'hydrated after the user chose c') host.querySelector('select')!.value = 'c';
    if (way === 'fresh') mount(page.browser, {}, host); else hydrate(page.browser, {}, host);
    const first = [host.querySelector('select')!.value, value.value];
    window.dispatchEvent(new PageTransitionEvent('pageshow'));
    say('select by', name + ',', way + ': page and model', first, 'after pageshow', [host.querySelector('select')!.value, value.value]);
  }
});

it('levels of new components whose runtime writes nothing, inside one that writes', () => {
  const errors = watchErrors();
  for (const levels of [20, 31, 32, 33, 34, 40, 60]) {
    const isShown = signal(false);
    const text = signal('-');
    const before = errors.length;
    let inner: Compiled<{}> = define({ template: html`<b></b>`, view: () => [], connect() {}, runtime() {} });
    for (let level = 1; level < levels; level += 1) {
      const use = instance(toBrowser(inner), {});
      inner = define({ template: html`<i>${PLACE}</i>`, view: () => [], connect(block) { content(block, use); }, runtime() {} });
    }
    const last = instance(toBrowser(inner), {});
    const outer = define({ template: html`<p>${CONTENT}</p>${PLACE}`, view: () => [], connect(block) { content(block, () => text.value); content(block, last); }, runtime() { text.value = 'written'; } });
    const { host } = renderFresh(define({ template: ONLY_PLACE, view: () => [], connect(block) { const use = instance(toBrowser(outer), {}); content(block, () => isShown.value && use); } }), {});
    isShown.value = true;
    say(levels, 'levels with a runtime that writes nothing, and one around them that writes: it shows', host.textContent, errors.slice(before));
  }
});

it('a function among the props of mount', () => {
  let calls = 0;
  let got: unknown;
  const page = define<{ save: () => string }>({ template: html`<b></b>`, view: () => [], connect() {}, runtime({ save }) { got = save.value; } });
  mount(page.browser, { save: () => { calls += 1; return 'saved'; } }, createHost());
  say('a function among the props of mount: called', calls, 'times, and runtime gets', got);
});
