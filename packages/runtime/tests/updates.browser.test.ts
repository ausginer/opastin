import { afterEach, describe, expect, it } from 'vitest';
import { effect, mount } from '../src/index.ts';
import { batch, signal, type Signal } from '../src/signals.ts';
import {
  attribute,
  content,
  elementRef,
  fragment,
  instance,
  list,
  property,
  type Block,
  type PropertyHole,
} from './support/connect.ts';
import {
  attributeHole,
  CONTENT,
  define,
  html,
  ONLY_PLACE,
  PLACE,
  REF,
  toBrowser,
  VALUE,
} from './support/define.ts';
import { createHost, readHtml, watchErrors } from './support/page.ts';

const P = html`<p>${CONTENT}</p>`;

afterEach(() => {
  document.body.replaceChildren();
});

/** Mounts a view that is only needed in the browser. */
const mountView = (connect: (block: Block) => void): HTMLElement => {
  const host = createHost();
  mount(
    define({ template: ONLY_PLACE, view: () => [], connect }).browser,
    {},
    host,
  );
  return host;
};

/** Counts how often its `runtime` starts. */
const createCounter = () => {
  const count = { starts: 0 };
  const component = define({
    template: html`<b></b>`,
    view: () => [],
    connect() {},
    runtime() {
      count.starts += 1;
    },
  });
  return { count, counter: instance(toBrowser(component), {}) };
};

describe('code that the same update removes', () => {
  it('should have no effect in a condition that subscribes late', () => {
    const errors = watchErrors();
    const draft = signal('b');
    const text = signal<{ title: string } | null>({ title: 'a' });
    const { count, counter } = createCounter();
    const ran: string[] = [];
    const host = mountView((block) => {
      const shown = fragment(html`<p>${PLACE}${PLACE}</p>`, (inner) => {
        content(inner, () => {
          ran.push(text.value ? 'title' : 'impossible');
          return text.value!.title;
        });
        content(inner, () => text.value === null && counter);
      });
      content(block, () => (draft.value || text.value ? shown : null));
    });
    draft.value = '';
    text.value = null;
    expect(ran).toEqual(['title', 'impossible']);
    expect(readHtml(host)).toBe('');
    expect(errors).toEqual([]);
    expect(count.starts).toBe(0);
  });

  it('should have no effect in a row whose data goes in the same batch', () => {
    const errors = watchErrors();
    const names = signal(new Map([[1, 'one']]));
    const ids = signal<readonly number[]>([1]);
    const { count, counter } = createCounter();
    const host = mountView((block) => {
      list(
        block,
        () => ids.value,
        (id) => id,
        (id) =>
          fragment(html`<p>${PLACE}${PLACE}</p>`, (row) => {
            content(row, () => names.value.get(id.value)!.toUpperCase());
            content(row, () => !names.value.has(id.value) && counter);
          }),
      );
    });
    batch(() => {
      ids.value = [];
      names.value = new Map();
    });
    expect(readHtml(host)).toBe('');
    expect(errors).toEqual([]);
    expect(count.starts).toBe(0);
  });

  it.each([false, true])(
    'should have no effect in a condition that depends on a row when the rows are written first is %s',
    (isRowsFirst) => {
      const errors = watchErrors();
      const names = signal(new Map([[1, 'one']]));
      const rows = signal([{ id: 1, isNamed: true }]);
      const { count, counter } = createCounter();
      const host = mountView((block) => {
        list(
          block,
          () => rows.value,
          ({ id }) => id,
          (row) =>
            fragment(ONLY_PLACE, (inner) => {
              const named = fragment(html`<p>${PLACE}${PLACE}</p>`, (place) => {
                content(place, () =>
                  names.value.get(row.peek().id)!.toUpperCase(),
                );
                content(place, () => !names.value.has(1) && counter);
              });
              content(inner, () => row.value.isNamed && named);
            }),
        );
      });
      const writes = [
        () => {
          names.value = new Map();
        },
        () => {
          rows.value = [{ id: 1, isNamed: false }];
        },
      ];
      batch(() => {
        for (const write of isRowsFirst ? writes.toReversed() : writes) {
          write();
        }
      });
      expect(readHtml(host)).toBe('');
      expect(errors).toEqual([]);
      expect(count.starts).toBe(0);
    },
  );

  it.each([1, 2, 3, 4, 5])(
    'should have no effect in a condition that depends on a row inside %i lists',
    (depth) => {
      type Tree = Readonly<{ isNamed: boolean; rows: readonly Tree[] }>;

      const createTree = (isNamed: boolean, levels = depth): Tree => ({
        isNamed,
        rows: levels > 1 ? [createTree(isNamed, levels - 1)] : [],
      });

      const errors = watchErrors();
      const names = signal(new Map([[1, 'one']]));
      const tree = signal([createTree(true)]);
      const connectRows = (
        block: Block,
        read: () => readonly Tree[],
        levels: number,
      ) => {
        list(
          block,
          read,
          () => 1,
          (row) =>
            fragment(ONLY_PLACE, (inner) => {
              if (levels > 1) {
                connectRows(inner, () => row.value.rows, levels - 1);
                return;
              }

              const named = fragment(P, (place) => {
                content(place, () => names.value.get(1)!.toUpperCase());
              });
              content(inner, () => row.value.isNamed && named);
            }),
        );
      };
      const host = mountView((block) => {
        connectRows(block, () => tree.value, depth);
      });
      expect(readHtml(host)).toBe('<p>ONE</p>');
      batch(() => {
        names.value = new Map();
        tree.value = [createTree(false)];
      });
      expect(readHtml(host)).toBe('');
      expect(errors).toEqual([]);
    },
  );

  it('should report no error of an expression that gets its value later in the update', () => {
    const errors = watchErrors();
    const names = signal(new Map([[1, 'one']]));
    const rows = signal([{ id: 1, nameId: 1 }]);
    const host = mountView((block) => {
      list(
        block,
        () => rows.value,
        ({ id }) => id,
        (row) =>
          fragment(P, (inner) => {
            content(inner, () =>
              names.value.get(row.value.nameId)!.toUpperCase(),
            );
          }),
      );
    });
    batch(() => {
      rows.value = [{ id: 1, nameId: 2 }];
      names.value = new Map([[2, 'two']]);
    });
    expect(readHtml(host)).toBe('<p>TWO</p>');
    expect(errors).toEqual([]);
  });
});

type Limits = Readonly<{ id: number; max: string; value: string }>;

const RANGE = html`<input type="range"${attributeHole('max')}${attributeHole('class')}${VALUE}>`;

/** `<input type="range" max={max} class={name} value={value} />` */
const connectRange = (
  block: Block,
  max: () => string,
  name: () => string,
  value: () => string,
) => {
  attribute(block, 'max', max);
  attribute(block, 'class', name);
  property(block, VALUE, value);
};

const UNWRITTEN: PropertyHole = { ...VALUE, server: 'nothing' };

const readRange = (host: Element): string => host.querySelector('input')!.value;

const inOrder = (isReversed: boolean, ...writes: Array<() => void>) => {
  batch(() => {
    for (const write of isReversed ? writes.toReversed() : writes) {
      write();
    }
  });
};

describe.each([false, true])(
  'a property that the user can change, when it is written first is %s',
  (isValueFirst) => {
    it('should get its value after the limits', () => {
      const max = signal('100');
      const value = signal('50');
      const host = mountView((block) => {
        content(
          block,
          fragment(RANGE, (inner) => {
            connectRange(
              inner,
              () => max.value,
              () => 'a',
              () => value.value,
            );
          }),
        );
      });
      inOrder(
        isValueFirst,
        () => {
          max.value = '200';
        },
        () => {
          value.value = '150';
        },
      );
      expect(readRange(host)).toBe('150');
    });

    it('should get its value after the limits of its row', () => {
      const rows = signal<readonly Limits[]>([
        { id: 1, max: '100', value: '50' },
      ]);
      const values = signal<Readonly<Record<number, string>>>({ 1: '50' });
      const host = mountView((block) => {
        list(
          block,
          () => rows.value,
          ({ id }) => id,
          (row) =>
            fragment(RANGE, (inner) => {
              connectRange(
                inner,
                () => row.value.max,
                () => 'a',
                () => values.value[row.peek().id]!,
              );
            }),
        );
      });
      inOrder(
        isValueFirst,
        () => {
          rows.value = [{ id: 1, max: '200', value: '' }];
        },
        () => {
          values.value = { 1: '150' };
        },
      );
      expect(readRange(host)).toBe('150');
    });
  },
);

describe('a property that the user can change', () => {
  it("should have the model's value in the runtime of a new row", () => {
    const rows = signal<readonly Limits[]>([]);
    const shared = { max: signal('100'), value: signal('50') };
    const seen: string[] = [];
    const row = define<{ limits: Limits }, {}, { field: HTMLInputElement }>({
      template: html`<input type="range"${attributeHole('max')}${REF}${VALUE}>`,
      view: () => [],
      connect(block, { limits }) {
        attribute(block, 'max', () => limits.value.max);
        const field = elementRef(block) as HTMLInputElement;
        property(block, VALUE, () => limits.value.value);
        return { field };
      },
      runtime(_, __, { field }) {
        seen.push(field.value, readRange(document.querySelector('#outside')!));
      },
    });
    mountView((block) => {
      content(
        block,
        fragment(
          html`<div><p id="outside">${CONTENT}</p>${PLACE}</div>`,
          (inner) => {
            content(
              inner,
              fragment(RANGE, (range) => {
                connectRange(
                  range,
                  () => shared.max.value,
                  () => 'a',
                  () => shared.value.value,
                );
              }),
            );
            list(
              inner,
              () => rows.value,
              ({ id }) => id,
              (limits) =>
                instance(toBrowser(row), { limits: () => limits.value }),
            );
          },
        ),
      );
    });
    batch(() => {
      rows.value = [{ id: 1, max: '200', value: '150' }];
      shared.value.value = '160';
      shared.max.value = '200';
    });
    expect(seen).toEqual(['150', '160']);
  });

  it('should show a new runtime what its setter changes in the model', () => {
    const value = signal('a');
    const shown = signal('nothing');
    const isOpen = signal(false);
    const seen: Array<string | null> = [];
    UpdatesField.onSet = (given) => {
      shown.value = given;
    };
    const late = define({
      template: html`<b></b>`,
      view: () => [],
      connect() {},
      runtime() {
        seen.push(document.querySelector('#shown')!.textContent);
      },
    });
    mountView((block) => {
      content(
        block,
        fragment(
          html`<div><p id="shown">${CONTENT}</p><updates-field${UNWRITTEN}></updates-field>${PLACE}</div>`,
          (inner) => {
            const opened = instance(toBrowser(late), {});
            content(inner, () => shown.value);
            property(inner, UNWRITTEN, () => value.value);
            content(inner, () => isOpen.value && opened);
          },
        ),
      );
    });
    batch(() => {
      isOpen.value = true;
      value.value = 'b';
    });
    expect(seen).toEqual(['b']);
  });

  it('should keep what the user chose when another attribute changes', () => {
    const name = signal('a');
    const host = mountView((block) => {
      content(
        block,
        fragment(RANGE, (inner) => {
          connectRange(
            inner,
            () => '100',
            () => name.value,
            () => '50',
          );
        }),
      );
    });
    host.querySelector('input')!.value = '70';
    name.value = 'b';
    expect(host.querySelector('.b')).not.toBeNull();
    expect(readRange(host)).toBe('70');
  });

  it('should get no write in a row that the same batch removes', () => {
    const ids = signal<readonly number[]>([1]);
    const value = signal('50');
    const host = mountView((block) => {
      list(
        block,
        () => ids.value,
        (id) => id,
        () =>
          fragment(RANGE, (inner) => {
            connectRange(
              inner,
              () => '100',
              () => 'a',
              () => value.value,
            );
          }),
      );
    });
    const field = host.querySelector('input')!;
    batch(() => {
      ids.value = [];
      value.value = '60';
    });
    expect(field.value).toBe('50');
  });

  it('should get no write when a write gives its signal the same value', () => {
    const value: Signal<string> = signal('50');
    const host = mountView((block) => {
      content(
        block,
        fragment(RANGE, (inner) => {
          connectRange(
            inner,
            () => '100',
            () => 'a',
            () => value.value,
          );
        }),
      );
    });
    host.querySelector('input')!.value = '70';
    value.value = '50';
    expect(readRange(host)).toBe('70');
  });
});

describe('an effect that never stops notifying itself', () => {
  it('should be reported, and let the writer go on', () => {
    const errors = watchErrors();
    const count = signal(0);
    const isOn = signal(false);
    const end = effect(() => {
      if (isOn.value) {
        count.value += 1;
      }
    });
    isOn.value = true;
    expect(errors).toEqual(['Cycle detected']);
    end();
  });
});

/** A field of a library that tells something else what it is given. */
class UpdatesField extends HTMLElement {
  static onSet: (value: string) => void = () => {};
  #value = '';

  get value(): string {
    return this.#value;
  }

  set value(value: string) {
    this.#value = value;
    UpdatesField.onSet(value);
  }
}

customElements.define('updates-field', UpdatesField);
