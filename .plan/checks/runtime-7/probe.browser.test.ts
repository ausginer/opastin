// What the candidate for repo:RD-21, repo:RD-22 and repo:RD-23 does, and what the package at 35cb6d2 does. It goes beside the tests of packages/runtime, and its lines that start with READ are the result.
import { afterEach, it } from 'vitest';
import { attribute, content, elementRef, fragment, instance, list, property, renderComponent, type PropertyHole } from '../src/generated.ts';
import { effect, hydrate, mount, renderToString } from '../src/index.ts';
import { batch, signal } from '../src/signals.ts';
import { attributeHole, CHECKED, CONTENT, define, html, ONLY_PLACE, PLACE, REF, toBrowser, toServer } from './support/define.ts';
import { createHost, readHtml, watchErrors, WAYS } from './support/page.ts';

afterEach(() => { document.body.replaceChildren(); });
const say = (...parts: readonly unknown[]): void => { console.log(['READ', ...parts.map((part) => (typeof part === 'string' ? part : JSON.stringify(part)))].join(' ')); };
const P = html`<p>${CONTENT}</p>`;
const SELECTED: PropertyHole = { kind: 'property', name: 'selected', server: { attribute: 'selected' }, editable: true };
const OPTION = html`<option${attributeHole('value')}${SELECTED}>${CONTENT}</option>`;
type Listen = 'currentTarget' | 'target';

// A select with selected on each option. The listener reads the select, or event.target as many authors do.
const createSelect = (names: { readonly value: readonly string[] }, value: { value: string }, listen: Listen, log: string[] = []) =>
  define<{}, {}, { select: HTMLSelectElement }>({
    template: html`<select${REF}>${CONTENT}</select>`,
    view: () => [undefined, names.value.map((item) => ({ template: OPTION, values: [item, item === value.value, item] }))],
    connect(block) {
      const select = elementRef(block) as HTMLSelectElement;
      list(block, () => names.value, (item) => item, (item) => fragment(OPTION, (row) => {
        attribute(row, 'value', () => item.value);
        property(row, SELECTED, () => item.value === value.value);
        content(row, () => item.value);
      }));
      return { select };
    },
    runtime(_, __, { select }) {
      for (const type of ['input', 'change']) select.addEventListener(type, (event) => {
        log.push(type + ' at ' + (event.target as Element).localName);
        value.value = (event[listen] as HTMLSelectElement).value;
      });
    },
  });
const pageshow = (): void => { window.dispatchEvent(new PageTransitionEvent('pageshow')); };
const find = (host: Element): HTMLSelectElement => host.querySelector('select')!;

it.each(['currentTarget', 'target'] as const)('the user chose another option before hydration, listener reads %s', (listen) => {
  for (const choice of ['a', 'c']) {
    const value = signal('b'); const log: string[] = [];
    const page = createSelect(signal(['a', 'b', 'c']), value, listen, log);
    const host = createHost(renderToString(page.server, {}));
    find(host).value = choice;
    hydrate(page.browser, {}, host);
    say('selected, the user chose', choice, 'of a, b, c (model b), listener reads', listen + ': page', find(host).value, 'model', value.value, 'events', log);
  }
});

it.each(WAYS)('random options and choices, %s', (way, render) => {
  let seed = 7; const random = (n: number): number => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const all = ['a', 'b', 'c', 'd', 'e'];
  let wrong = 0, steps = 0;
  for (let run = 0; run < 60; run += 1) {
    const pick = (): string[] => all.filter(() => random(2)).toSorted(() => random(3) - 1);
    const start = pick(); if (!start.length) start.push('a');
    const names = signal<readonly string[]>(start); const value = signal(start[random(start.length)]!);
    const page = createSelect(names, value, 'currentTarget');
    const { host } = render(page, {});
    const check = (): void => {
      steps += 1;
      const parsed = document.createElement('div'); parsed.innerHTML = renderToString(page.server, {});
      if (find(host).value !== value.value || find(parsed).value !== value.value) wrong += 1;
    };
    check(); pageshow(); check();
    for (let step = 0; step < 8; step += 1) {
      if (random(3) === 0) { const select = find(host); select.value = names.value[random(names.value.length)]!; select.dispatchEvent(new Event('change')); }
      else {
        const next = pick(); if (!next.length) next.push('c');
        const chosen = next[random(next.length)]!;
        const writes = [() => { names.value = next; }, () => { value.value = chosen; }];
        batch(() => { for (const write of random(2) ? writes : writes.toReversed()) write(); });
      }
      check();
    }
  }
  say('selected, random options, orders, models and choices,', way + ':', wrong, 'of', steps, 'states wrong');
});

it.each(WAYS)('options that come later, %s', (way, render) => {
  const names = signal<readonly string[]>([]); const value = signal('b');
  const { host } = render(createSelect(names, value, 'currentTarget'), {});
  names.value = ['a', 'b', 'c'];
  const later = find(host).value; pageshow();
  say('selected, options come later,', way + ': page', later, 'after pageshow', find(host).value, 'model', value.value);
});

it.each(WAYS)('no option has the value of the model, %s', (way, render) => {
  const value = signal('none'); const names = signal(['a', 'b']);
  const { host } = render(createSelect(names, value, 'currentTarget'), {});
  const first = [find(host).value, value.value]; pageshow();
  say('selected, no option is the model\'s,', way + ': page and model', first, 'after pageshow', [find(host).value, value.value]);
});

it('radio buttons', () => {
  const RADIO = html`<input type="radio" name="mode"${attributeHole('value')}${CHECKED}>`;
  for (const choice of [0, 2]) {
    const value = signal('b'); const names = ['a', 'b', 'c']; const log: string[] = [];
    const page = define<{}, {}, { form: HTMLFormElement }>({
      template: html`<form${REF}>${CONTENT}</form>`,
      view: () => [undefined, names.map((item) => ({ template: RADIO, values: [item, item === value.value] }))],
      connect(block) {
        const form = elementRef(block) as HTMLFormElement;
        list(block, () => names, (item) => item, (item) => fragment(RADIO, (row) => { attribute(row, 'value', () => item.value); property(row, CHECKED, () => item.value === value.value); }));
        return { form };
      },
      runtime(_, __, { form }) { form.addEventListener('change', ({ target }) => { log.push((target as HTMLInputElement).value); value.value = (target as HTMLInputElement).value; }); },
    });
    const host = createHost(renderToString(page.server, {}));
    host.querySelectorAll('input')[choice]!.checked = true;
    hydrate(page.browser, {}, host);
    say('radio buttons, the user chose', names[choice]!, 'of a, b, c (model b): page', host.querySelector<HTMLInputElement>(':checked')!.value, 'model', value.value, 'change at', log);
  }
});

// A page whose branch shows a component. Something on the way to the failed code changes later.
type Names = Readonly<Record<string, { title: string } | undefined>>;
it.each(WAYS)('a new component that fails, and what makes it possible, %s', (way, render) => {
  const errors = watchErrors();
  for (const repair of ['the data', 'a prop that init copied', 'the condition inside', 'a signal that init read'] as const) {
    const open = signal(false), id = signal('x'), isInner = signal(true), prefix = signal<string | null>(repair === 'a signal that init read' ? null : '');
    const names = signal<Names>({ y: { title: 'y' } });
    const child = define<{ id: string }, { copied: string }>({
      template: html`<div>${PLACE}</div>`,
      init: (props) => ({ copied: prefix.value!.concat(props.id) }),
      view: (_, { copied }) => [isInner.value && { template: P, values: [names.value[copied]!.title] }],
      connect(block, _, { copied }) { const inner = fragment(P, (row) => { content(row, () => names.value[copied.value]!.title); }); content(block, () => isInner.value && inner); },
    });
    const page = define({
      template: html`<main>${PLACE}</main>`,
      view: (_, __, use) => [open.value && renderComponent(toServer(child), { id: id.value }, use)],
      connect(block) { const use = instance(toBrowser(child), { id: () => id.value }); content(block, () => open.value && use); },
    });
    const { host, end } = render(page, {});
    if (repair === 'a signal that init read') id.value = 'y';
    open.value = true;
    const before = readHtml(host), count = errors.splice(0).length;
    if (repair === 'the data') names.value = { x: { title: 'x' } };
    if (repair === 'a prop that init copied') id.value = 'y';
    if (repair === 'the condition inside') isInner.value = false;
    if (repair === 'a signal that init read') prefix.value = '';
    say('a new component fails,', way + ', then', repair, 'changes in a later update:', before, '->', readHtml(host), '| server', renderToString(page.server, {}), '| errors', count, 'then', errors.length);
    end(); names.value = {}; open.value = false; open.value = true;
    if (errors.splice(0).length > 0) say('  errors after the end');
  }
});

it('a place that stays wrong', () => {
  const errors = watchErrors(); const position = signal(0), open = signal(false); let attempts = 0;
  const broken = fragment(P, (inner) => { content(inner, () => { attempts += 1; void position.value; return (undefined as unknown as string).trim(); }); });
  mount(define({ template: ONLY_PLACE, view: () => [], connect(block) { content(block, () => open.value && broken); } }).browser, {}, createHost());
  open.value = true;
  for (let step = 0; step < 5; step += 1) position.value += 1;
  say('a branch with a real defect that reads the position, 5 changes of it: attempts', attempts, 'errors', errors.length);
});

it('hydration that fails after nested repairs', () => {
  const errors = watchErrors();
  const text = (value: string) => define({ template: P, view: () => [value], connect(block) { content(block, value); } });
  const bad = define({ template: P, init: (): {} => { throw new Error('init'); }, view: () => [], connect() {} });
  const outer = define({ template: html`<section>${PLACE}${PLACE}</section>`, view: () => [], connect(block) { content(block, instance(toBrowser(text('new')), {})); content(block, 'same'); } });
  for (const [name, source, connectsBad] of [['one repair', '<main><p>old</p><p>b</p></main>', false], ['a repair inside a repair', '<main><section><p>old</p>other</section><p>b</p></main>', true], ['the host is rendered again', '<main><p>old</p><i></i></main>', false]] as const) {
    const page = define({ template: html`<main>${PLACE}${PLACE}</main>`, view: () => [], connect(block) { content(block, instance(toBrowser(connectsBad ? outer : text('new')), {})); content(block, instance(toBrowser(bad), {})); } });
    const host = createHost(source); const elements = [...host.querySelectorAll('*')]; let thrown = '';
    try { hydrate(page.browser, {}, host); } catch (error) { thrown = String(error); }
    const now = [...host.querySelectorAll('*')];
    say('hydration throws after', name + ':', thrown, '| host', readHtml(host), '| the same elements', now.length === elements.length && now.every((element, index) => element === elements[index]), '| errors', errors);
  }
});

it('a batch that writes the data after the list, in a list inside a list', () => {
  const errors = watchErrors(); const ids = signal<readonly string[]>(['a']), names = signal<Names>({ a: { title: 'a' } });
  const inner = (id: { readonly value: string }) => fragment(P, (row) => { content(row, () => names.value[id.value]!.title); });
  const host = createHost();
  mount(define({ template: html`<main>${CONTENT}</main>`, view: () => [], connect(block) { list(block, () => ids.value, (id) => id, (id) => fragment(html`<div>${CONTENT}</div>`, (row) => { list(row, () => [id.value], (key) => key, inner); })); }, runtime() { effect(() => { if (ids.value.length > 1) names.value = { a: { title: 'a' }, b: { title: 'b' }, c: { title: 'c' } }; }); } }).browser, {}, host);
  ids.value = ['b', 'a', 'c'];
  say('new rows with a list inside, whose data an effect sets:', readHtml(host), '| errors', errors);
});
