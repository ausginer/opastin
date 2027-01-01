// Recheck of the feature proof of #6: what the repairs of runtime-8 do where its rows don't look. It goes beside the tests of packages/runtime, and its lines that start with READ are the result.
import { afterEach, it } from 'vitest';
import { attribute, content, elementRef, fragment, instance, keyed, list, OptionalRef, property, RowRefs, type Block, type PropertyHole } from '../src/generated.ts';
import { effect, hydrate, mount, renderToString } from '../src/index.ts';
import { batch, signal, type ReadonlySignal } from '../src/signals.ts';
import { attributeHole, CHECKED, CONTENT, define, html, PLACE, REF, SELECTED, toBrowser, VALUE } from './support/define.ts';
import { createHost, describeNodes, describeServer, readHtml, watchErrors, WAYS } from './support/page.ts';

afterEach(() => { document.body.replaceChildren(); });
const say = (...parts: readonly unknown[]): void => { console.log(['READ', ...parts.map((part) => (typeof part === 'string' ? part : JSON.stringify(part)))].join(' ')); };
const P = html`<p>${CONTENT}</p>`;
const DIV = html`<div>${PLACE}</div>`;
const PAIR = html`<div>${PLACE}${PLACE}</div>`;
const PART = html`<section class="part">${PLACE}</section>`;
const MAIN = html`<main>${PLACE}</main>`;

type Item = Readonly<{ key: string; ref: string }>;
type Env = Readonly<{ item: () => Item }>;
type Node = Readonly<{ server: (env: Env) => unknown; connect: (block: Block, env: Env) => void; text: string }>;

it.each(WAYS)('random views whose data comes and goes, %s', (way, render) => {
  const errors = watchErrors();
  let seed = way === 'fresh' ? 11 : 29;
  const random = (n: number): number => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const REFS = ['a', 'b', 'c', 'd'];
  let compared = 0, failing = 0, wrong = 0, noisy = 0, lives = 0, afterEnd = 0, recovered = 0;
  for (let run = 0; run < 250; run += 1) {
    const flags = [signal(false), signal(true), signal(false)];
    const gates = [signal<string | null>(null), signal<string | null>('')];
    const lists = [signal<readonly Item[]>([]), signal<readonly Item[]>([])];
    const titles = signal<Readonly<Record<string, string | undefined>>>({ a: 'A' });
    const linked = signal<Readonly<Record<string, string | undefined>>>({ a: 'A' });
    let live = 0, twice = 0, reads = 0;
    const need = (from: ReadonlySignal<Readonly<Record<string, string | undefined>>>, ref: string): string => { reads += 1; return from.value[ref]!.toLowerCase(); };
    const build = (depth: number): Node => {
      const kind = depth === 0 ? 0 : 1 + random(5);
      if (kind === 0) {
        const from = random(2) ? titles : linked;
        return { text: from === titles ? 'text' : 'linked text', server: ({ item }) => ({ template: P, values: [need(from, item().ref)] }), connect(block, { item }) { content(block, fragment(P, (inner) => { content(inner, () => need(from, item().ref)); })); } };
      }
      const child = build(depth - 1);
      if (kind === 1) {
        const flag = flags[random(3)]!;
        return { text: 'if(' + child.text + ')', server: (env) => flag.value && { template: DIV, values: [child.server(env)] }, connect(block, env) { const shown = fragment(DIV, (inner) => { child.connect(inner, env); }); content(block, () => flag.value && shown); } };
      }
      if (kind === 2) {
        const items = lists[random(2)]!;
        return { text: 'list(' + child.text + ')', server: () => items.value.map((item) => ({ template: DIV, values: [child.server({ item: () => item })] })), connect(block) { list(block, () => items.value, ({ key }) => key, (item) => fragment(DIV, (inner) => { child.connect(inner, { item: () => item.value }); })); } };
      }
      if (kind === 3) {
        const other = build(depth - 1);
        return { text: child.text + ' + ' + other.text, server: (env) => ({ template: PAIR, values: [child.server(env), other.server(env)] }), connect(block, env) { content(block, fragment(PAIR, (inner) => { child.connect(inner, env); other.connect(inner, env); })); } };
      }
      const gate = gates[random(2)]!;
      const isKeyed = kind === 5;
      const part = define<{ item: Item }, { copied: string }>({
        template: PART,
        init: ({ item }) => ({ copied: gate.value!.concat(item.ref) }),
        view: () => [],
        connect(block, props, model) { child.connect(block, { item: () => (isKeyed ? { key: '', ref: model.copied.value } : props.item.value) }); },
        runtime() { let isLive = true; live += 1; return () => { if (!isLive) twice += 1; isLive = false; live -= 1; }; },
      });
      return {
        text: (isKeyed ? 'keyed ' : '') + 'part(' + child.text + ')',
        server(env) { const item = env.item(); void gate.value!.length; return { template: PART, values: [child.server({ item: () => item })] }; },
        connect(block, { item }) { const made = instance(toBrowser(part), { item: () => item() }); if (isKeyed) keyed(block, () => item().ref, made); else content(block, made); },
      };
    };
    const view: Node = build(2 + random(3));
    const root: Env = { item: () => ({ key: 'a', ref: 'a' }) };
    flags[1]!.value = false; gates[0]!.value = '';
    const page = define({
      template: MAIN, view: () => [view.server(root)], connect(block) { view.connect(block, root); },
      runtime() { effect(() => { linked.value = titles.value; }); },
    });
    const { host, end } = render(page, {});
    gates[0]!.value = random(2) ? '' : null;
    errors.length = 0;
    let wasFailing = false;
    for (let step = 0; step < 14; step += 1) {
      const writes = Array.from({ length: 1 + random(5) }, () => [
        () => { const flag = flags[random(3)]!; flag.value = !flag.peek(); },
        () => { lists[random(2)]!.value = REFS.filter(() => random(2)).toSorted(() => random(3) - 1).map((key) => ({ key, ref: random(3) ? key : REFS[random(4)]! })); },
        () => { titles.value = Object.fromEntries(REFS.filter((ref) => ref === 'a' || random(4)).map((ref) => [ref, ref + String(random(3))])); },
        () => { gates[random(2)]!.value = random(3) ? '' : null; },
      ][random(4)]!);
      if (random(3)) batch(() => { for (const write of writes) write(); }); else for (const write of writes) write();
      const count = errors.splice(0).length;
      let expected: unknown;
      try { expected = describeServer(page.server, {}); } catch { failing += 1; wasFailing = true; continue; }
      compared += 1; recovered += wasFailing ? 1 : 0; wasFailing = false;
      if (JSON.stringify(describeNodes(host)) !== JSON.stringify(expected)) { wrong += 1; if (wrong < 4) say('  wrong,', way, view.text, '|', readHtml(host), '| server', renderToString(page.server, {})); }
      if (count > 0 && writes.length === 1) { noisy += 1; }
      if (live !== host.querySelectorAll('.part').length || twice) lives += 1;
    }
    end(); reads = 0; errors.length = 0;
    titles.value = {}; lists[0]!.value = [{ key: 'z', ref: 'z' }]; for (const flag of flags) flag.value = !flag.peek(); for (const gate of gates) gate.value = null;
    if (reads || errors.length || live) afterEnd += 1;
  }
  say('random views,', way + ':', wrong, 'of', compared, 'states differ from the server,', recovered, 'of them after one that failed;', failing, 'states fail on the server too; an error for one write into a good state', noisy, '; runtimes and elements disagree', lives, '; something runs after the end', afterEnd);
});

it.each(WAYS)('refs of a list that failed and was tried again, %s', (way, render) => {
  watchErrors();
  const names = signal<readonly string[]>(['a']); const titles = signal<Readonly<Record<string, string | undefined>>>({ a: 'A' });
  const rows = new RowRefs<string, Element>(); const extra = new OptionalRef<Element>(); const open = signal(false);
  const ROW = html`<p${REF}>${CONTENT}</p>`;
  const page = define({
    template: html`<main>${PLACE}${PLACE}</main>`,
    view: () => [names.value.map((name) => ({ template: ROW, values: [undefined, titles.value[name]!.trim()] })), open.value && { template: ROW, values: [undefined, titles.value['x']!.trim()] }],
    connect(block) {
      list(block, () => names.value, (name) => name, (name) => fragment(ROW, (row) => { rows.add(row, name.peek(), elementRef(row)); content(row, () => titles.value[name.value]!.trim()); }), [rows]);
      const shown = fragment(ROW, (row) => { extra.add(row, elementRef(row)); content(row, () => titles.value['x']!.trim()); });
      content(block, () => open.value && shown);
    },
  });
  const { host } = render(page, {});
  const read = (): unknown => [[...rows.signal.value].map(([key, element]) => key + (element.isConnected ? '' : ' (gone)')).join(), extra.signal.value && extra.signal.value.isConnected];
  names.value = ['b', 'a', 'c']; open.value = true;
  const failed = read();
  titles.value = { a: 'A', b: 'B', x: 'X' };
  const half = read();
  titles.value = { a: 'A', b: 'B', c: 'C', x: 'X' };
  say('refs of a failed list and branch,', way + ': failed', failed, 'data for one', half, 'all data', read(), readHtml(host));
});

it.each(WAYS)('a place goes back after a branch that failed, %s', (way, render) => {
  const errors = watchErrors(); const tab = signal('one'); const data = signal<string | undefined>(undefined);
  const page = define({
    template: MAIN, view: () => [],
    connect(block) {
      const one = fragment(html`<input>`, () => {}); const two = fragment(P, (inner) => { content(inner, () => data.value!.trim()); });
      content(block, () => (tab.value === 'one' ? one : two));
    },
  });
  const host = createHost(way === 'fresh' ? '' : '<main><input></main>'); void render;
  (way === 'fresh' ? mount : hydrate)(page.browser, {}, host);
  const field = host.querySelector('input')!; field.value = 'typed';
  tab.value = 'two'; const kept = host.querySelector('input') === field; tab.value = 'one';
  const back = host.querySelector('input') === field; const before = errors.length;
  data.value = 'late';
  say('a tab that failed, and back,', way + ': kept', kept, 'the same field after', back, 'errors', before, 'then data: ', readHtml(host), 'errors', errors.length);
});

const RADIO = html`<input type="radio" name="mode"${attributeHole('value')}${CHECKED}>`;
it('radio buttons beside one without a hole', () => {
  const value = signal('b'); const log: string[] = [];
  const page = define<{}, {}, { form: HTMLFormElement }>({
    template: html`<form${REF}><input type="radio" name="mode" value="none">${PLACE}</form>`,
    view: () => [undefined, { template: RADIO, values: ['b', value.value === 'b'] }],
    connect(block) { const form = elementRef(block) as HTMLFormElement; content(block, fragment(RADIO, (row) => { attribute(row, 'value', 'b'); property(row, CHECKED, () => value.value === 'b'); })); return { form }; },
    runtime(_, __, { form }) { form.addEventListener('change', ({ target }) => { log.push((target as HTMLInputElement).value); value.value = (target as HTMLInputElement).value; }); },
  });
  const host = createHost(renderToString(page.server, {})); host.querySelector('input')!.checked = true;
  hydrate(page.browser, {}, host);
  say('a radio button without a hole that the user chose: page', host.querySelector<HTMLInputElement>(':checked')!.value, 'model', value.value, 'change at', log);
});

it('two groups of radio buttons, a select with multiple, and a checkbox, before hydration', () => {
  const log: string[] = []; const names = ['a', 'b', 'c'];
  const OPTION = html`<option${attributeHole('value')}${SELECTED}>${CONTENT}</option>`;
  const GROUP = html`<input type="radio"${attributeHole('name')}${attributeHole('value')}${CHECKED}>`;
  const page = define<{}, {}, { form: HTMLFormElement }>({
    template: html`<form${REF}><fieldset>${CONTENT}</fieldset><select multiple>${CONTENT}</select><input type="checkbox" value="box"${CHECKED}><input value="x"${CHECKED}></form>`,
    view: () => [undefined, ['g', 'h'].flatMap((group) => names.map((name) => ({ template: GROUP, values: [group, name, name === 'b'] }))), names.map((name) => ({ template: OPTION, values: [name, name === 'b', name] })), false, false],
    connect(block) {
      const form = elementRef(block) as HTMLFormElement;
      list(block, () => ['g', 'h'].flatMap((group) => names.map((name) => group + name)), (name) => name, (name) => fragment(GROUP, (row) => { attribute(row, 'name', () => name.value[0]!); attribute(row, 'value', () => name.value[1]!); property(row, CHECKED, () => name.value[1] === 'b'); }));
      list(block, () => names, (name) => name, (name) => fragment(OPTION, (row) => { attribute(row, 'value', () => name.value); property(row, SELECTED, () => name.value === 'b'); content(row, () => name.value); }));
      property(block, CHECKED, false); property(block, CHECKED, false);
      return { form };
    },
    runtime(_, __, { form }) { for (const type of ['input', 'change']) form.addEventListener(type, ({ target }) => { const field = target as HTMLInputElement; log.push(type + ' ' + field.localName + ' ' + field.name + field.value); }); },
  });
  const host = createHost(renderToString(page.server, {}));
  const fields = host.querySelectorAll('input'); fields[0]!.checked = true; fields[5]!.checked = true; fields[6]!.checked = true;
  const options = host.querySelectorAll('option'); options[0]!.selected = true; options[2]!.selected = true;
  hydrate(page.browser, {}, host);
  say('two groups, a select with multiple and a checkbox:', log);
});

it('a select without a selected option, after the first pageshow', () => {
  const OPTION = html`<option${attributeHole('value')}${SELECTED}>${CONTENT}</option>`;
  for (const when of ['mounted after the page has loaded', 'an update later'] as const) {
    const value = signal(when === 'an update later' ? 'b' : 'none'); const log: string[] = []; const names = ['a', 'b'];
    const page = define<{}, {}, { select: HTMLSelectElement }>({
      template: html`<select${REF}>${CONTENT}</select>`, view: () => [],
      connect(block) { const select = elementRef(block) as HTMLSelectElement; list(block, () => names, (name) => name, (name) => fragment(OPTION, (row) => { attribute(row, 'value', () => name.value); property(row, SELECTED, () => name.value === value.value); content(row, () => name.value); })); return { select }; },
      runtime(_, __, { select }) { select.addEventListener('change', () => { log.push('change'); value.value = select.value; }); },
    });
    const host = createHost(); mount(page.browser, {}, host);
    if (when === 'an update later') { window.dispatchEvent(new PageTransitionEvent('pageshow')); value.value = 'none'; }
    say('no option is selected,', when + ': page', host.querySelector('select')!.value, 'model', value.value, 'events', log);
  }
});

it('what the user typed in a part that is repaired, before an error leaves hydrate', () => {
  const errors = watchErrors(); const isBroken = signal(true); const log: string[] = [];
  const part = define<{}, { text: string }, { field: HTMLInputElement }>({
    template: html`<section><input${REF}${VALUE}><p>${CONTENT}</p></section>`, init: () => ({ text: '' }), view: (_, { text }) => [undefined, text, 'server'],
    connect(block, _, { text }) { const field = elementRef(block) as HTMLInputElement; property(block, VALUE, () => text.value); content(block, 'browser'); return { field }; },
    runtime(_, { text }, { field }) { field.addEventListener('input', () => { log.push('input ' + field.value); text.value = field.value; }); },
  });
  const page = define({
    template: html`<main>${PLACE}${PLACE}</main>`, view: () => [{ template: html`<section><input${REF}${VALUE}><p>${CONTENT}</p></section>`, values: [undefined, '', 'server'] }, null],
    connect(block) { content(block, instance(toBrowser(part), {})); content(block, () => { if (isBroken.value) throw new Error('view'); return null; }); },
  });
  const host = createHost(renderToString(page.server, {})); const field = host.querySelector('input')!; field.value = 'typed'; field.focus();
  let thrown = ''; try { hydrate(page.browser, {}, host); } catch (error) { thrown = String(error); }
  say('typed in a part that was repaired, then an error:', thrown, 'the same field', host.querySelector('input') === field, field.value, readHtml(host), 'events', log, 'errors', errors);
});
void attributeHole; export type { PropertyHole };
