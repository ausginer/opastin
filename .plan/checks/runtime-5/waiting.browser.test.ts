// Which writes, errors and `runtime`s of one update reach whom, and where the
// engine's limit of 100 rounds is met. It goes beside the tests of packages/runtime.
import { effect as engineEffect } from '@preact/signals-core';
import { expect, it } from 'vitest';
import { content, elementRef, fragment, instance, list, property, type Block, type Fragment } from '../src/generated.ts';
import { effect, mount } from '../src/index.ts';
import { batch, signal, type Signal } from '../src/signals.ts';
import { CONTENT, define, html, ONLY_PLACE, PLACE, REF, toBrowser, VALUE, type Compiled } from './support/define.ts';
import { createHost, watchErrors } from './support/page.ts';

const say = (...parts: readonly unknown[]): void => {
  console.log(['READ', ...parts.map((part) => (typeof part === 'string' ? part : JSON.stringify(part)))].join(' '));
};
const use = (component: Compiled<{}>): Fragment => instance(toBrowser(component), {});
/** One element with a text. */
const leaf = (text: () => string, runtime: () => void): Compiled<{}> =>
  define<{}, {}, { root: Element }>({
    template: html`<b${REF}>${CONTENT}</b>`,
    view: () => [],
    connect(block) {
      const root = elementRef(block) as Element;
      content(block, text);
      return { root };
    },
    runtime,
  });
const around = (connect: (block: Block) => void, runtime?: () => void): Compiled<{}> =>
  define({ template: html`<main>${PLACE}</main>`, view: () => [], connect, runtime });
const when = (component: Compiled<{}>, isShown: () => boolean): Compiled<{}> =>
  around((block) => {
    const shown = use(component);
    content(block, () => isShown() && shown);
  });
const show = (component: Compiled<{}>): HTMLElement => {
  const host = createHost();
  mount(component.browser, {}, host);
  return host;
};

it('siblings', () => {
  for (const isFirst of [true, false]) {
    const keys = signal(isFirst ? [0, 1, 2, 3] : []);
    const seen: string[] = [];
    const host = createHost();
    const row = () => {
      const text = signal('-');
      return use(leaf(() => text.value, () => {
        seen.push(host.textContent);
        text.value = 'x';
      }));
    };
    mount(around((block) => {
      list(block, () => keys.value, (key) => key, row);
    }).browser, {}, host);
    keys.value = [0, 1, 2, 3];
    say(isFirst ? 'first mount:' : 'later update:', 'each sibling finds', seen, 'and the next line', host.textContent);
  }
});

it('a component that a child opens', () => {
  for (const isFirst of [true, false]) {
    const isShown = signal(isFirst);
    const isOpen = signal(false);
    const order: string[] = [];
    const inside = leaf(() => '', () => order.push('inside the opened one'));
    const opened = around((block) => {
      content(block, use(inside));
    }, () => order.push('the opened one'));
    const opener = leaf(() => '', () => {
      order.push('child');
      isOpen.value = true;
    });
    const parent = define({
      template: html`<main>${PLACE}${PLACE}</main>`,
      view: () => [],
      connect(block) {
        const shown = use(opened);
        content(block, use(opener));
        content(block, () => isOpen.value && shown);
      },
      runtime: () => void order.push('parent'),
    });
    show(when(parent, () => isShown.value));
    isShown.value = true;
    say(isFirst ? 'first mount:' : 'later update:', order.join(', '));
  }
});

it.each([false, true])('levels of new components, with a field on each: %s', (hasField) => {
  const errors = watchErrors();

  for (const [levels, isFirst] of [[120, true], [25, false], [26, false], [33, false], [34, false], [60, false]] as const) {
    const isShown = signal(isFirst);
    const before = errors.length;
    let missed = 0;
    let starts = 0;
    let component: Compiled<{}> | undefined;
    const host = createHost();

    for (let level = 0; level < levels; level += 1) {
      const inner = component;
      const text = signal('-');
      component = define({
        template: hasField ? html`<i>${CONTENT}</i><input${VALUE}>${PLACE}` : html`<i>${CONTENT}</i>${PLACE}`,
        view: () => [],
        connect(block) {
          content(block, () => text.value);
          if (hasField) property(block, VALUE, () => text.value);
          content(block, inner && use(inner));
        },
        runtime() {
          starts += 1;
          if (!host.textContent.endsWith('x'.repeat(level))) missed += 1;
          text.value = 'x';
        },
      });
    }

    mount(when(component!, () => isShown.value).browser, {}, host);
    isShown.value = true;
    const written = host.textContent.replaceAll('-', '').length;
    say(isFirst ? 'first mount,' : 'later update,', hasField ? 'with a field,' : 'text alone,', levels, 'levels:', starts, 'started,', written, 'written,', missed, 'miss a write inside,', errors.length - before, 'times', errors[before] ?? 'no error');
  }
});

it.each(['the package', 'the engine'])('a chain of effects of %s', (from) => {
  const errors = watchErrors();
  const link = from === 'the package' ? effect : engineEffect;
  const chain = (length: number): [first: Signal<string>, last: Signal<string>] => {
    const links = Array.from({ length: length + 1 }, () => signal('old'));
    for (let index = 0; index < length; index += 1) {
      link(() => {
        links[index + 1]!.value = links[index]!.value;
      });
    }
    return [links[0]!, links.at(-1)!];
  };

  for (let length = 0; length < 6; length += 1) {
    const before = errors.length;
    const data = signal<{ text: string } | null>({ text: 'text' });
    const [first, last] = chain(length);
    show(when(leaf(() => data.value!.text, () => {}), () => last.value === 'old'));
    batch(() => {
      data.value = null;
      first.value = 'new';
    });

    const isShown = signal(false);
    const [written, passed] = chain(length);
    let seen = '';
    const child = leaf(() => passed.value, () => {
      written.value = 'new';
    });
    const host: HTMLElement = show(when(around((block) => {
      content(block, use(child));
    }, () => {
      seen = host.textContent;
    }), () => isShown.value));
    isShown.value = true;
    say(length, 'effects of', from + ':', errors.length - before, 'false errors of a removed branch; the parent finds', seen, 'and the next line', host.textContent);
  }
});

it('lists inside lists', () => {
  const errors = watchErrors();

  for (const depth of [1, 3, 5, 10, 20, 40, 80, 120]) {
    type Tree = Readonly<{ isNamed: boolean; rows: readonly Tree[] }>;
    const create = (isNamed: boolean, levels = depth): Tree => ({ isNamed, rows: levels > 1 ? [create(isNamed, levels - 1)] : [] });
    const before = errors.length;
    const data = signal<string | null>('one');
    const tree = signal([create(true)]);
    const connect = (block: Block, read: () => readonly Tree[], levels: number): void => {
      list(block, read, () => 1, (row) => fragment(ONLY_PLACE, (inner) => {
        if (levels > 1) {
          connect(inner, () => row.value.rows, levels - 1);
          return;
        }
        const named = fragment(html`<p>${CONTENT}</p>`, (place) => {
          content(place, () => data.value!.toUpperCase());
        });
        content(inner, () => row.value.isNamed && named);
      }));
    };
    const host = show(define({ template: ONLY_PLACE, view: () => [], connect: (block) => { connect(block, () => tree.value, depth); } }));
    let thrown = '';
    try {
      batch(() => {
        data.value = null;
        tree.value = [create(false)];
      });
    } catch (error) {
      thrown = String(error);
    }
    say(depth, 'lists inside each other:', errors.length - before, 'errors', errors.slice(before, before + 2), 'the DOM has', JSON.stringify(host.textContent), thrown);
  }
});

it('many rows at once', () => {
  const errors = watchErrors();
  const source = signal(1);
  const keys = Array.from({ length: 1000 }, (_, key) => key);
  const host = show(around((block) => {
    list(block, () => keys, (key) => key, (key) => fragment(html`<input${VALUE}><b>${CONTENT}</b>`, (row) => {
      property(row, VALUE, () => `${key.value} ${source.value}`);
      content(row, () => {
        if (source.value > 1) throw new Error(`row ${key.value}`);
        return 'fine';
      });
    }));
  }));
  source.value = 2;
  say('1000 rows:', [...host.querySelectorAll('input')].filter(({ value }) => value.endsWith(' 2')).length, 'fields written and', new Set(errors).size, 'errors reported in one update');
});

it('a mount inside a batch', () => {
  const text = signal('old');
  const host = createHost();
  let seen = '';
  const child = leaf(() => text.value, () => {
    text.value = 'new';
  });
  batch(() => {
    mount(around((block) => {
      content(block, use(child));
    }, () => {
      seen = host.textContent;
    }).browser, {}, host);
  });
  say('a mount inside a batch: the parent finds', seen, 'and after the batch', host.textContent);
  expect(host.textContent).toBe('new');
});
