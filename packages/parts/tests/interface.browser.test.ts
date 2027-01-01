import { afterEach, describe, expect, it } from 'vitest';
import {
  attribute,
  content,
  create,
  element,
  html,
  hydrate,
  keyed,
  list,
  Mismatch,
  renderToString,
  setup,
  type Part,
  type Template,
} from '../src/index.ts';
import { createHost } from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

/** The two ways in which a template gets to the page. */
const WAYS = [
  [
    'fresh',
    <T extends Template<any>>(template: T) => {
      const host = createHost();
      const group = create<T['holes']>(template);
      group.insert(host);
      return { host, group };
    },
  ],
  [
    'hydrated',
    <T extends Template<any>>(template: T) => {
      const host = createHost(renderToString(template));
      return { host, group: hydrate<T['holes']>(host, template) };
    },
  ],
] as const;

describe.each(WAYS)('setup, %s', (_, render) => {
  const createRows = () => {
    const log: string[] = [];
    const row = (id: number, text: string, isOpen = false) =>
      keyed(
        id,
        setup(
          isOpen
            ? html`<li class="open"><button${element()}>${content(text)}</button></li>`
            : html`<li><button${element()}>${content(text)}</button></li>`,
          ({ root, parts: [button, label] }) => {
            log.push(`made ${id}`);
            button.addEventListener('click', () => {
              label.write(`${root!.localName} ${id}`);
            });
            return () => {
              log.push(`gone ${id}`);
            };
          },
        ),
      );
    return { log, row };
  };

  it('should get the parts of a row once', () => {
    const { log, row } = createRows();
    const { host, group } = render(
      html`<ul>${list([row(1, 'a'), row(2, 'b')])}</ul>`,
    );
    group.parts[0].write([row(2, 'c'), row(1, 'a')]);
    expect(log).toEqual(['made 1', 'made 2']);
    host.querySelector('button')!.click();
    expect(host.textContent).toBe('li 2a');
    group.parts[0].write([row(1, 'a')]);
    group[Symbol.dispose]();
    group[Symbol.dispose]();
    expect(log).toEqual(['made 1', 'made 2', 'gone 2', 'gone 1']);
    expect(host.childNodes).toHaveLength(0);
  });

  it('should run again when the literal of a row changes under its key', () => {
    const { log, row } = createRows();
    const { host, group } = render(
      html`<ul>${list([row(1, 'a'), row(2, 'b')])}</ul>`,
    );
    const [, second] = host.querySelectorAll('li');
    group.parts[0].write([row(1, 'a', true), row(2, 'b')]);
    expect(log).toEqual(['made 1', 'made 2', 'made 1', 'gone 1']);
    expect(host.querySelectorAll('li')[0]!.className).toBe('open');
    expect(host.querySelectorAll('li')[1]).toBe(second);
  });
});

describe.each(WAYS)('a place with a template, %s', (_, render) => {
  const show = (key: unknown, text: string) =>
    html`<p>${content(keyed(key, html`<b>${content(text)}</b>`))}</p>`;

  it('should keep its elements for the same key', () => {
    const { host, group } = render(show(1, 'a'));
    const before = host.querySelector('b');
    group.write(show(1, 'b'));
    expect(host.querySelector('b')).toBe(before);
    expect(host.textContent).toBe('b');
  });

  it('should get new elements for another key', () => {
    const { host, group } = render(show(1, 'a'));
    const before = host.querySelector('b');
    group.write(show(2, 'b'));
    expect(host.querySelector('b')).not.toBe(before);
    expect(host.textContent).toBe('b');
  });
});

describe.each(WAYS)("a class of the user's own, %s", (_, render) => {
  class ClassNames implements Part<readonly string[]> {
    static toAttribute(names: readonly string[]): string {
      return names.join(' ');
    }

    readonly #element: Element;

    constructor(target: Element) {
      this.#element = target;
    }

    write(names: readonly string[]): void {
      this.#element.className = names.join(' ');
    }

    [Symbol.dispose](): void {
      this.#element.className = 'ended';
    }
  }

  const template = (...names: readonly string[]) =>
    html`<p${attribute('class', names, ClassNames)}></p>`;

  it('should write, and end with its group', () => {
    const { host, group } = render(template('a', 'b'));
    const { root } = group;
    expect(host.innerHTML).toBe('<p class="a b"></p>');
    group.parts[0].write(['c', 'd']);
    expect(host.innerHTML).toBe('<p class="c d"></p>');
    group[Symbol.dispose]();
    expect(root!.className).toBe('ended');
  });
});

describe('an object that no literal made', () => {
  it('should be a text, whatever fields it has', () => {
    const value: unknown = JSON.parse(
      '{ "chunks": ["<img>"], "holes": [], "template": { "chunks": ["<img>"], "holes": [] } }',
    );
    const template = html`<p>${content(value as string)}</p>`;
    const text = '<p>[object Object]</p>';
    expect(renderToString(template)).toBe(text);
    expect(create(template).root!.outerHTML).toBe(text);
  });
});

describe('a shadow root', () => {
  it('should be hydrated', () => {
    const template = (text: string) => html`<p>${content(text)}</p>`;
    const host = createHost();
    host.setHTMLUnsafe(
      `<div><template shadowrootmode="open">${renderToString(template('a'))}</template></div>`,
    );
    const { shadowRoot } = host.firstElementChild!;
    const before = shadowRoot!.firstElementChild;
    hydrate(shadowRoot!, template('a')).write(template('b'));
    expect(shadowRoot!.firstElementChild).toBe(before);
    expect(shadowRoot!.innerHTML).toBe('<p>b</p>');
  });
});

describe('a hydration that throws', () => {
  const template = (isBroken: boolean, log: string[]) => {
    const row = (name: string) =>
      keyed(
        name,
        setup(html`<li>${content(name)}</li>`, () => {
          if (isBroken && name === 'b') {
            throw new RangeError(name);
          }

          log.push(`made ${name}`);
          return () => {
            log.push(`gone ${name}`);
          };
        }),
      );
    return html`<hr>${list(['a', 'b'].map(row))}`;
  };

  it('should leave no group and no change for a Mismatch', () => {
    const log: string[] = [];
    const host = createHost('<hr><li>x</li><li>y</li><li>z</li>');
    const before = host.innerHTML;
    expect(() => hydrate(host, template(false, log))).toThrow(Mismatch);
    expect(host.innerHTML).toBe(before);
    expect(log).toEqual([]);
  });

  it("should put the server's elements back when a setup throws", () => {
    const log: string[] = [];
    const host = createHost('<hr><p>x</p><li>b</li>');
    const before = [...host.children];
    expect(() => hydrate(host, template(true, log))).toThrow(RangeError);
    expect([...host.children]).toEqual(before);
    expect(log).toEqual(['made a', 'gone a']);
  });
});
