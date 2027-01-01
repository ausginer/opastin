import { afterEach, describe, expect, it } from 'vitest';
import { effect, hydrate, renderToString } from '../src/index.ts';
import { signal } from '../src/signals.ts';
import {
  content,
  elementRef,
  instance,
  keyed,
  property,
  renderComponent,
} from './support/connect.ts';
import {
  CONTENT,
  define,
  html,
  REF,
  toBrowser,
  toServer,
  VALUE,
  type Compiled,
} from './support/define.ts';
import { createHost, renderFresh, WAYS } from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

type Query = { query: string };

/** A field whose model copies the prop, and follows it when it is linked. */
const createField = (isLinked: boolean): Compiled<Query> =>
  define<Query, Query, { field: HTMLInputElement }>({
    template: html`<input${REF}${VALUE}>`,
    init: ({ query }) => ({ query }),
    view: (_, { query }) => [undefined, query],
    connect(block, _, { query }) {
      const field = elementRef(block) as HTMLInputElement;
      property(block, VALUE, () => query.value);
      return { field };
    },
    runtime(props, { query }, { field }) {
      field.addEventListener('input', () => {
        query.value = field.value;
      });

      if (isLinked) {
        effect(() => {
          query.value = props.query.value;
        });
      }
    },
  });

const createPage = (isLinked: boolean, hasKey = false) => {
  const query = signal('a');
  const field = createField(isLinked);
  const page = define({
    template: html`<main>${CONTENT}</main>`,
    view: (_, __, use) => [
      renderComponent(toServer(field), { query: query.value }, use),
    ],
    connect(block) {
      const child = instance(toBrowser(field), { query: () => query.value });

      if (hasKey) {
        keyed(block, () => query.value, child);
      } else {
        content(block, child);
      }
    },
  });
  return { page, query };
};

const findField = (host: Element) => host.querySelector('input')!;

const type = (host: Element, text: string) => {
  const field = findField(host);
  field.value = text;
  field.dispatchEvent(new Event('input', { bubbles: true }));
};

describe.each(WAYS)('a prop that init copies, %s', (_, render) => {
  it('should be a starting value', () => {
    const { page, query } = createPage(false);
    const { host } = render(page, {});
    expect(findField(host).value).toBe('a');
    query.value = 'b';
    expect(findField(host).value).toBe('a');
    type(host, 'typed');
    query.value = 'c';
    expect(findField(host).value).toBe('typed');
  });

  it('should replace the field when runtime links them', () => {
    const { page, query } = createPage(true);
    const { host } = render(page, {});
    query.value = 'b';
    expect(findField(host).value).toBe('b');
    type(host, 'typed');
    query.value = 'b';
    expect(findField(host).value).toBe('typed');
    query.value = 'c';
    expect(findField(host).value).toBe('c');
  });

  it('should start again with a new key', () => {
    const { page, query } = createPage(false, true);
    const { host } = render(page, {});
    const before = findField(host);
    type(host, 'typed');
    query.value = 'b';
    expect(findField(host).value).toBe('b');
    expect(findField(host) === before).toBe(false);
  });
});

describe('a linked prop', () => {
  it('should keep the text that was typed before hydration', () => {
    const { page, query } = createPage(true);
    const host = createHost(renderToString(page.server, {}));
    findField(host).value = 'typed early';
    hydrate(page.browser, {}, host);
    expect(findField(host).value).toBe('typed early');
    query.value = 'b';
    expect(findField(host).value).toBe('b');
  });
});

describe('a prop that the parent leaves out', () => {
  it('should be a signal without a value', () => {
    let seen: unknown = 'nothing';
    const child = define<{ name?: string }>({
      template: html`<b>${CONTENT}</b>`,
      view: ({ name }) => [name],
      connect(block, { name }) {
        content(block, () => name.value);
      },
      runtime({ name }) {
        seen = name.value;
      },
    });
    renderFresh(child, {});
    expect(seen).toBeUndefined();
  });
});
