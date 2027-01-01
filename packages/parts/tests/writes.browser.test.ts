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
  property,
  renderToString,
  setup,
  type Row,
  type Template,
} from '../src/index.ts';
import { createHost } from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

/** Runs code of the page when the browser tells it something. */
class WritingElement extends HTMLElement {
  static readonly observedAttributes: readonly string[] = ['state'];
  static onConnect: ((element: Element) => void) | null = null;
  static onDisconnect: ((element: Element) => void) | null = null;
  static onChange: ((element: Element) => void) | null = null;

  connectedCallback(): void {
    const run = WritingElement.onConnect;
    WritingElement.onConnect = null;
    run?.(this);
  }

  disconnectedCallback(): void {
    const run = WritingElement.onDisconnect;
    WritingElement.onDisconnect = null;
    run?.(this);
  }

  attributeChangedCallback(): void {
    const run = WritingElement.onChange;
    WritingElement.onChange = null;
    run?.(this);
  }
}

/** Tells whether the function still waits, and drops it. */
const take = (event: 'onConnect' | 'onDisconnect') => {
  const isWaiting = WritingElement[event] !== null;
  WritingElement[event] = null;
  return isWaiting;
};

/** Keys in the order of their numbers. */
const sort = (keys: readonly number[]) => keys.toSorted((a, b) => a - b);

customElements.define('writing-element', WritingElement);

/** A list in a place, and the keys of the rows that were made and that have ended. */
const createList = (around: (rows: Template) => Template) => {
  const made: number[] = [];
  const ended: number[] = [];
  const row = (key: number): Row =>
    keyed(
      key,
      setup(
        html`<writing-element><input${attribute('id', `r${key}`)}></writing-element>`,
        () => {
          made.push(key);
          return () => {
            ended.push(key);
          };
        },
      ),
    );
  let write!: (keys: readonly number[]) => void;
  const host = createHost();
  const inner = setup(
    html`${list([1, 2, 3].map(row))}`,
    ({ parts: [part] }) => {
      write = (keys) => {
        part.write(keys.map(row));
      };
    },
  );
  const group = create(html`<section>${content(around(inner))}</section>`);
  group.insert(host);
  return {
    host,
    made,
    ended,
    write: (keys: readonly number[]) => {
      write(keys);
    },
    close: () => {
      group.parts[0].write('closed');
    },
    readIds: () =>
      Array.from(host.querySelectorAll('input'), ({ id }) =>
        Number(id.slice(1)),
      ),
  };
};

/** The ways in which a list can be in the template that is closed. */
const AROUND: ReadonlyArray<
  readonly [name: string, around: (rows: Template) => Template]
> = [
  ['the root', (rows) => rows],
  ['the content of an element', (rows) => html`<ul>${content(rows)}</ul>`],
  ['among other roots', (rows) => html`<hr>${content(rows)}<hr>`],
  ['the last root', (rows) => html`<hr>${content(rows)}`],
];

describe.each(AROUND)('a list that is %s', (_, around) => {
  const WRITES = [
    ['some rows', [1, 3, 4]],
    ['rows in another order', [3, 5, 1]],
    ['only new rows', [4, 5]],
    ['no row', []],
  ] as const;

  describe.each(WRITES)('and gets %s', (_name, keys) => {
    it.each(['onConnect', 'onDisconnect'] as const)(
      'should leave nothing when %s closes it',
      (event) => {
        const { host, made, ended, write, close } = createList(around);
        WritingElement[event] = close;
        write(keys);

        // Without a new row, nothing connects.
        if (take(event)) {
          close();
        }

        expect(host.innerHTML).toBe('<section>closed</section>');
        expect(sort(ended)).toEqual(sort(made));
      },
    );

    it.each(['onConnect', 'onDisconnect'] as const)(
      'should show the rows of a write that %s starts',
      (event) => {
        const { made, ended, write, readIds } = createList(around);
        const last = [6, 1, 7];
        WritingElement[event] = () => {
          write(last);
        };
        write(keys);

        if (take(event)) {
          write(last);
        }

        expect(readIds()).toEqual(last);
        expect(sort([...ended, ...last])).toEqual(sort(made));
      },
    );

    // Chromium fires `blur` while it removes the element, and the others don't.
    it.each([0, 1, 2])(
      'should leave nothing when a listener for blur in row %i closes it',
      (index) => {
        const { host, made, ended, write, close } = createList(around);
        const field = host.querySelectorAll('input')[index]!;
        field.addEventListener('blur', close);
        field.focus();
        write(keys);
        close();
        expect(host.innerHTML).toBe('<section>closed</section>');
        expect(sort(ended)).toEqual(sort(made));
      },
    );
  });
});

describe('a group that an element writes while it is written', () => {
  it('should have every value of the later write', () => {
    const template = (state: string, title: string) =>
      html`<writing-element${attribute('state', state)}${attribute('title', title)}></writing-element>`;
    const group = create(template('1', 'one'));
    WritingElement.onChange = () => {
      group.write(template('3', 'three'));
    };
    group.write(template('2', 'two'));
    expect(group.root!.outerHTML).toBe(
      '<writing-element state="3" title="three"></writing-element>',
    );
  });
});

describe('a part that an element writes while it is written', () => {
  it('should have the later value of a property', () => {
    class LateField extends HTMLElement {
      onWrite: (() => void) | null = null;
      #data: unknown;

      get data(): unknown {
        return this.#data;
      }

      set data(value: unknown) {
        const run = this.onWrite;
        this.onWrite = null;
        run?.();
        this.#data = value;
      }
    }

    customElements.define('late-field', LateField);
    const { parts } = create(
      html`<late-field${element<LateField>()}${property('data', 1)}></late-field>`,
    );
    const [field, data] = parts;
    field.onWrite = () => {
      data.write(3);
    };
    data.write(2);
    expect(field.data).toBe(3);
  });
});

describe('a write after the end', () => {
  it('should do nothing', () => {
    const host = createHost();
    const template = (text: string) =>
      html`${content(text)}<i${attribute('title', text)}${element()}></i>${list([keyed(1, html`${content(text)}`)])}`;
    const group = create(template('a'));
    group.insert(host);
    const [text, title, icon, rows] = group.parts;
    group[Symbol.dispose]();
    expect(host.childNodes).toHaveLength(0);
    group.write(template('b'));
    text.write(null);
    title.write('b');
    rows.write([]);
    expect(host.childNodes).toHaveLength(0);
    expect(icon.outerHTML).toBe('<i title="a"></i>');
  });
});

describe('a property that the server left out', () => {
  it('should keep what its setup writes', () => {
    const template = setup(html`<i${property('data', 1)}></i>`, ({ parts }) => {
      parts[0].write(2);
    });
    const host = createHost(renderToString(template));
    hydrate(host, template);
    expect(host.firstElementChild).toHaveProperty('data', 2);
  });
});
