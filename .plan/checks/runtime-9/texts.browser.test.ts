// Recheck of the feature proof of #6: what the README.md says on early input and on radio buttons, against the package. It goes beside the tests of packages/runtime, and its lines that start with READ are the result.
import { afterEach, it } from 'vitest';
import { attribute, elementRef, fragment, list, property } from '../src/generated.ts';
import { hydrate, renderToString } from '../src/index.ts';
import { attributeHole, CHECKED, CONTENT, define, html, REF, VALUE } from './support/define.ts';
import { createHost } from './support/page.ts';

afterEach(() => { document.body.replaceChildren(); });
const say = (...parts: readonly unknown[]): void => { console.log(['READ', ...parts.map((part) => (typeof part === 'string' ? part : JSON.stringify(part)))].join(' ')); };

it.each([true, false])('a field that the user typed in before hydration, with value in the view: %s', (isBound) => {
  const log: string[] = [];
  const page = define<{}, { text: string }, { field: HTMLInputElement }>({
    template: isBound ? html`<input${REF}${VALUE}>` : html`<input${REF}>`, init: () => ({ text: '' }),
    view: (_, { text }) => (isBound ? [undefined, text] : [undefined]),
    connect(block, _, { text }) { const field = elementRef(block) as HTMLInputElement; if (isBound) property(block, VALUE, () => text.value); return { field }; },
    runtime(_, { text }, { field }) { for (const type of ['input', 'change']) field.addEventListener(type, () => { log.push(type); text.value = field.value; }); (window as any).readText = () => text.value; },
  });
  const host = createHost(renderToString(page.server, {})); const field = host.querySelector('input')!; field.value = 'typed';
  hydrate(page.browser, {}, host);
  const first = [...log]; window.dispatchEvent(new PageTransitionEvent('pageshow'));
  say('typed before hydrate,', isBound ? 'value in the view:' : 'no value in the view:', 'page', field.value, 'model', (window as any).readText(), 'events', first, 'after pageshow', log);
});

it('the radio buttons of the README.md', () => {
  const RADIO = html`<input type="radio" name="level"${attributeHole('value')}${CHECKED}>`; const levels = ['a', 'b', 'c'];
  for (const choice of [0, 2]) {
    const log: string[] = [];
    const page = define<{}, { level: string }, { form: HTMLFormElement }>({
      template: html`<form${REF}>${CONTENT}</form>`, init: () => ({ level: 'b' }),
      view: (_, { level }) => [undefined, levels.map((l) => ({ template: RADIO, values: [l, l === level] }))],
      connect(block, _, { level }) { const form = elementRef(block) as HTMLFormElement; list(block, levels, (l) => l, (l) => fragment(RADIO, (row) => { attribute(row, 'value', () => l.value); property(row, CHECKED, () => l.value === level.value); })); return { form }; },
      runtime(_, { level }, { form }) { form.addEventListener('change', ({ target }) => { level.value = (target as HTMLInputElement).value; log.push(level.value); }); (window as any).readLevel = () => level.value; },
    });
    const host = createHost(renderToString(page.server, {})); host.querySelectorAll('input')[choice]!.checked = true; hydrate(page.browser, {}, host);
    say('radio buttons, each with checked, the user chose', levels[choice]!, ': page', host.querySelector<HTMLInputElement>(':checked')!.value, 'model', (window as any).readLevel(), 'change', log);
  }
});
