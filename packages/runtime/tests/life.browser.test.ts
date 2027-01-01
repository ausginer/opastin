import { asyncComputed, effect as engineEffect } from '@preact/signals-core';
import { afterEach, describe, expect, it } from 'vitest';
import {
  effect,
  hydrate,
  mount,
  renderToString,
  type Cleanup,
} from '../src/index.ts';
import { batch, signal, subscribeTo } from '../src/signals.ts';
import {
  content,
  elementRef,
  fragment,
  instance,
  keyed,
  list,
  property,
  renderComponent,
  type Block,
  type Fragment,
} from './support/connect.ts';
import {
  CONTENT,
  define,
  html,
  ONLY_PLACE,
  PLACE,
  REF,
  toBrowser,
  toServer,
  VALUE,
  type Compiled,
} from './support/define.ts';
import { createHost, readHtml, renderFresh, WAYS } from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

type Runtime = (element: HTMLElement) => Cleanup;

/** `<b>{text}</b>`, with a `runtime` that gets the element. */
const createChild = (
  runtime: Runtime,
  text: () => string = () => 'child',
): Compiled<{}> =>
  define<{}, {}, { root: HTMLElement }>({
    template: html`<b${REF}>${CONTENT}</b>`,
    view: () => [undefined, text()],
    connect(block) {
      const root = elementRef(block) as HTMLElement;
      content(block, text);
      return { root };
    },
    runtime: (_, __, { root }) => runtime(root),
  });

/** A component whose view is one place inside an element. */
const createParent = (
  view: () => unknown,
  connect: (block: Block) => void,
  runtime?: () => Cleanup,
): Compiled<{}> =>
  define({
    template: html`<main>${PLACE}</main>`,
    view: () => [view()],
    connect,
    runtime,
  });

const render = (component: Compiled<{}>) =>
  renderComponent(toServer(component), {}, ({ fallback }) => fallback);
const use = (component: Compiled<{}>): Fragment =>
  instance(toBrowser(component), {});

/** Shows the child while `isShown`. */
const createCondition = (child: Compiled<{}>, isShown: () => boolean) =>
  createParent(
    () => isShown() && render(child),
    (block) => {
      const shown = use(child);
      content(block, () => isShown() && shown);
    },
  );

const createList = (child: Compiled<{}>, keys: () => readonly number[]) =>
  createParent(
    () => keys().map(() => render(child)),
    (block) => {
      list(
        block,
        keys,
        (key) => key,
        () => use(child),
      );
    },
  );

describe('the runtimes of one later update', () => {
  it('should let a parent wait for an instance that the runtime of its child makes', () => {
    const isShown = signal(false);
    const isOpen = signal(false);
    const order: string[] = [];
    const nested = createParent(
      () => false,
      (block) => {
        content(
          block,
          use(
            createChild(() => {
              order.push('inside the new one');
            }),
          ),
        );
      },
      () => {
        order.push('the new one');
      },
    );
    const opener = createChild(() => {
      order.push('child');
      isOpen.value = true;
    });
    const parent = define({
      template: html`<main>${PLACE}${PLACE}</main>`,
      view: () => [],
      connect(block) {
        const opened = use(nested);
        content(block, use(opener));
        content(block, () => isOpen.value && opened);
      },
      runtime() {
        order.push('parent');
      },
    });
    renderFresh(
      createCondition(parent, () => isShown.value),
      {},
    );
    isShown.value = true;
    expect(order).toEqual([
      'child',
      'inside the new one',
      'the new one',
      'parent',
    ]);
  });

  it("should show a parent what an effect of the engine makes of its child's write", () => {
    const isShown = signal(false);
    const written = signal('old');
    const passed = signal('old');
    const seen: string[] = [];
    const end = engineEffect(() => {
      passed.value = written.value;
    });
    const child = createChild(
      () => {
        written.value = 'new';
      },
      () => passed.value,
    );
    const { host } = renderFresh(
      createCondition(
        createParent(
          () => false,
          (block) => {
            content(block, use(child));
          },
          () => {
            seen.push(readHtml(host));
          },
        ),
        () => isShown.value,
      ),
      {},
    );
    isShown.value = true;
    expect(seen).toEqual(['<main><main><b>new</b></main></main>']);
    end();
  });
});

describe.each([
  ['mount', mount],
  ['hydrate', hydrate],
])('%s', (name, render) => {
  it('should not subscribe the effect that calls it', () => {
    const source = signal('a');
    let runs = 0;
    const page = define<{}, { text: string }>({
      template: html`<p>${CONTENT}</p>`,
      init: () => ({ text: source.value }),
      view: (_props, { text }) => [text],
      connect(block, _props, { text }) {
        content(block, () => text.value);
      },
    });
    const host = createHost(renderToString(page.server, {}));
    const end = engineEffect(() => {
      runs += 1;
      render(page.browser, {}, host);
    });
    source.value = 'b';
    expect(runs).toBe(1);
    end();
  });

  it('should not subscribe the effect that calls it to what a listener reads', () => {
    const source = signal('a');
    const seen: string[] = [];
    let runs = 0;
    const page = define<{}, {}, { field: HTMLInputElement }>({
      template: html`<input${REF}${VALUE}>`,
      view: () => [undefined, 'model'],
      connect(block) {
        const field = elementRef(block) as HTMLInputElement;
        property(block, VALUE, () => 'model');
        return { field };
      },
      runtime(_props, _model, { field }) {
        field.addEventListener('input', () => {
          seen.push(source.value);
        });
        field.dispatchEvent(new Event('input'));
      },
    });
    const host = createHost(renderToString(page.server, {}));
    host.querySelector('input')!.value = 'typed';
    const end = engineEffect(() => {
      runs += 1;
      render(page.browser, {}, host);
    });
    source.value = 'b';
    // `hydrate` tells it of the text that was typed before, too.
    expect(seen).toEqual(name === 'hydrate' ? ['a', 'a'] : ['a']);
    expect(runs).toBe(1);
    end();
  });
});

describe('the end of a mount', () => {
  it('should not subscribe the effect that calls it', () => {
    const source = signal('a');
    const seen: string[] = [];
    const page = createParent(
      () => false,
      (block) => {
        content(
          block,
          fragment(html`<life-leaver></life-leaver>`, () => {}),
        );
      },
      () => () => {
        seen.push(`the returned function ${source.value}`);
      },
    );
    LifeLeaver.onLeave = () => {
      seen.push(`an element that leaves ${source.value}`);
    };
    const endMount = mount(page.browser, {}, createHost());
    let runs = 0;
    const end = engineEffect(() => {
      runs += 1;
      endMount();
    });
    source.value = 'b';
    expect(seen).toEqual([
      'an element that leaves a',
      'the returned function a',
    ]);
    expect(runs).toBe(1);
    end();
  });

  it('should run no effect of an instance that ends after the writer', () => {
    const source = signal('a');
    let runs = 0;
    const writer = createChild(() => () => {
      source.value = 'b';
    });
    const reader = createChild(
      () => {},
      () => {
        runs += 1;
        return source.value;
      },
    );
    const end = mount(
      define({
        template: html`<main>${PLACE}${PLACE}</main>`,
        view: () => [],
        connect(block) {
          content(block, use(writer));
          content(block, use(reader));
        },
      }).browser,
      {},
      createHost(),
    );
    runs = 0;
    end();
    expect(source.value).toBe('b');
    expect(runs).toBe(0);
  });
});

describe.each(WAYS)('the life of an instance, %s', (_, renderPage) => {
  it('should run no effect after a row and after the mount have ended', () => {
    const keys = signal([1, 2, 3]);
    const text = signal('a');
    let runs = 0;
    const child = createChild(
      () => {},
      () => {
        runs += 1;
        return text.value;
      },
    );
    const { host, end } = renderPage(
      createList(child, () => keys.value),
      {},
    );
    keys.value = [1, 3];
    runs = 0;
    text.value = 'b';
    expect(runs).toBe(2);
    expect(readHtml(host)).toBe('<main><b>b</b><b>b</b></main>');

    end();
    runs = 0;
    text.value = 'c';
    expect(runs).toBe(0);
    expect(host.childNodes).toHaveLength(0);
  });

  it('should run a runtime when its root is in the document', () => {
    const keys = signal([1]);
    const seen: boolean[] = [];
    const child = createChild((element) => {
      seen.push(element.isConnected);
    });
    renderPage(
      createList(child, () => keys.value),
      {},
    );
    expect(seen).toEqual([true]);
    keys.value = [1, 2];
    expect(seen).toEqual([true, true]);
  });

  it('should run a runtime in a branch inside a new branch', () => {
    const isShown = signal(false);
    const seen: boolean[] = [];
    const child = createChild((element) => {
      seen.push(element.isConnected);
    });
    renderPage(
      createCondition(
        createCondition(child, () => true),
        () => isShown.value,
      ),
      {},
    );
    isShown.value = true;
    expect(seen).toEqual([true]);
  });

  it.each([true, false])(
    'should run the runtime of a child before the one of its parent when shown at once is %s',
    (isShownAtOnce) => {
      const isShown = signal(isShownAtOnce);
      const order: string[] = [];
      const child = createChild(() => {
        order.push('child');
      });
      const parent = createParent(
        () => render(child),
        (block) => {
          content(block, use(child));
        },
        () => {
          order.push('parent');
        },
      );
      renderPage(
        createCondition(parent, () => isShown.value),
        {},
      );
      isShown.value = true;
      expect(order).toEqual(['child', 'parent']);
    },
  );

  it.each([true, false])(
    'should never run a runtime that ends before its turn when shown at once is %s',
    (isShownAtOnce) => {
      const isShown = signal(isShownAtOnce);
      let runs = 0;
      const child = createChild(() => {
        isShown.value = false;
      });
      const parent = createParent(
        () => render(child),
        (block) => {
          content(block, use(child));
        },
        () => {
          runs += 1;
        },
      );
      const { host } = renderPage(
        createCondition(parent, () => isShown.value),
        {},
      );
      isShown.value = true;
      expect(readHtml(host)).toBe('<main></main>');
      expect(runs).toBe(0);
    },
  );

  it.each([true, false])(
    'should show what a runtime writes after it returns when shown at once is %s',
    (isShownAtOnce) => {
      const isShown = signal(isShownAtOnce);
      const text = signal('a');
      const seen: Array<string | null> = [];
      const child = createChild(
        (element) => {
          text.value = 'b';
          seen.push(element.textContent);
        },
        () => text.value,
      );
      const parent = createParent(
        () => render(child),
        (block) => {
          content(block, use(child));
        },
        () => {
          // The child's runtime has returned.
          seen.push(document.querySelector('b')!.textContent);
        },
      );
      const { host } = renderPage(
        createCondition(parent, () => isShown.value),
        {},
      );
      isShown.value = true;
      expect(seen).toEqual(['a', 'b']);
      expect(readHtml(host)).toBe('<main><main><b>b</b></main></main>');
    },
  );

  it('should end what a runtime makes with its instance', () => {
    const isShown = signal(true);
    const source = signal(0);
    const runs = { effect: 0, engine: 0, loads: 0, inner: 0 };
    const child = createChild(() => {
      effect(() => {
        subscribeTo(source);
        runs.effect += 1;
        effect(() => {
          subscribeTo(source);
          runs.inner += 1;
        });
      });
      engineEffect(() => {
        subscribeTo(source);
        runs.engine += 1;
      });
      asyncComputed(() => {
        runs.loads += 1;
        return Promise.resolve(source.value);
      });
    });
    renderPage(
      createCondition(child, () => isShown.value),
      {},
    );
    source.value = 1;
    expect(runs).toMatchObject({ effect: 2, engine: 2, loads: 2 });
    isShown.value = false;
    const before = { ...runs };
    source.value = 2;
    expect(runs).toEqual(before);
  });

  it.each(['branch', 'row', 'key', 'parent', 'mount'])(
    'should call the returned function once, after the nodes have gone, at the end of its %s',
    (way) => {
      const isShown = signal(true);
      const isRow = signal(true);
      const key = signal(1);
      const seen: boolean[] = [];
      let runs = 0;
      const child = createChild((element) => {
        runs += 1;
        return () => {
          seen.push(element.isConnected);
        };
      });
      const withKey = createParent(
        () => render(child),
        (block) => {
          keyed(block, () => key.value, use(child));
        },
      );
      const row = createCondition(withKey, () => isShown.value);
      const parent = createList(row, () => (isRow.value ? [1] : []));
      const isParent = signal(true);
      const { end } = renderPage(
        createCondition(parent, () => isParent.value),
        {},
      );
      expect(runs).toBe(1);

      if (way === 'branch') {
        isShown.value = false;
      } else if (way === 'row') {
        isRow.value = false;
      } else if (way === 'key') {
        key.value = 2;
      } else if (way === 'parent') {
        isParent.value = false;
      } else {
        end();
      }

      expect(seen).toEqual([false]);
      expect(runs).toBe(way === 'key' ? 2 : 1);
    },
  );
});

describe('runtime', () => {
  it('should not run again when a signal that it reads changes', () => {
    const source = signal(0);
    const isShown = signal(false);
    let runs = 0;
    const child = createChild(() => {
      subscribeTo(source);
      runs += 1;
    });
    const page = createCondition(child, () => isShown.value);
    const host = createHost();
    let mounts = 0;
    // An application can mount in an effect of its own.
    engineEffect(() => {
      mounts += 1;
      mount(createCondition(child, () => true).browser, {}, host);
    });
    mount(page.browser, {}, createHost());
    isShown.value = true;
    source.value = 1;
    expect({ runs, mounts }).toEqual({ runs: 2, mounts: 1 });
  });

  it('should end everything when it ends the mount itself', () => {
    const isShown = signal(false);
    const source = signal(0);
    const seen: string[] = [];
    const child = createChild(() => {
      end();
      effect(() => {
        seen.push(`run ${source.value}`);
      });
      return () => {
        seen.push('end');
      };
    });
    const end = mount(
      createCondition(child, () => isShown.value).browser,
      {},
      createHost(),
    );
    isShown.value = true;
    source.value = 1;
    expect(seen).toEqual(['run 0', 'end']);
  });

  it('should run for many new rows and for deep new components in one write', () => {
    const isShown = signal(false);
    const text = signal(0);
    let runs = 0;
    let child = createChild(
      () => {
        runs += 1;
        text.value += 1;
      },
      () => String(text.value),
    );

    const wrap = (inner: Compiled<{}>) =>
      createParent(
        () => render(inner),
        (block) => {
          content(block, use(inner));
        },
        () => {
          runs += 1;
        },
      );

    for (let depth = 0; depth < 120; depth += 1) {
      child = wrap(child);
    }

    const keys = Array.from({ length: 300 }, (_, key) => key);
    const host = createHost();
    mount(
      createParent(
        () => {},
        (block) => {
          const deep = use(child);
          content(block, () => isShown.value && deep);
        },
      ).browser,
      {},
      host,
    );
    const rows = signal<readonly number[]>([]);
    mount(
      createList(
        createChild(() => {
          runs += 1;
          text.value += 1;
        }),
        () => rows.value,
      ).browser,
      {},
      createHost(),
    );
    batch(() => {
      isShown.value = true;
      rows.value = keys;
    });
    expect(runs).toBe(121 + 300);
    expect(host.textContent).toBe('301');
  });
});

describe('effect', () => {
  it('should end an effect that it made before it runs again', () => {
    const source = signal(0);
    const other = signal(0);
    let runs = 0;
    const end = effect(() => {
      subscribeTo(source);
      effect(() => {
        subscribeTo(other);
        runs += 1;
      });
    });
    source.value = 1;
    runs = 0;
    other.value = 1;
    expect(runs).toBe(1);
    end();
    other.value = 2;
    expect(runs).toBe(1);
  });

  it('should call the returned function before the next run and at the end', () => {
    const source = signal(0);
    const seen: string[] = [];
    const end = effect(() => {
      const { value } = source;
      seen.push(`run ${value}`);
      return () => {
        seen.push(`end ${value}`);
      };
    });
    source.value = 1;
    end();
    expect(seen).toEqual(['run 0', 'end 0', 'run 1', 'end 1']);
  });

  it('should live until its own end when a listener makes it', () => {
    const source = signal(0);
    let runs = 0;
    let endEffect = () => {};
    const child = createChild((element) => {
      element.addEventListener('click', () => {
        endEffect = effect(() => {
          subscribeTo(source);
          runs += 1;
        });
      });
    });
    const host = createHost();
    const end = mount(child.browser, {}, host);
    host.querySelector('b')!.click();
    end();
    source.value = 1;
    expect(runs).toBe(2);
    endEffect();
    source.value = 2;
    expect(runs).toBe(2);
  });
});

describe('a component whose whole view is a place', () => {
  it('should be usable as the root', () => {
    const child = createChild(() => {});
    const root = define({
      template: ONLY_PLACE,
      view: () => [render(child)],
      connect(block) {
        content(
          block,
          fragment(ONLY_PLACE, (inner) => {
            content(inner, use(child));
          }),
        );
      },
    });
    const host = createHost();
    mount(root.browser, {}, host);
    expect(readHtml(host)).toBe('<b>child</b>');
  });
});

/** An element of a library that does something when it leaves the document. */
class LifeLeaver extends HTMLElement {
  static onLeave: (element: Element) => void = () => {};

  disconnectedCallback(): void {
    LifeLeaver.onLeave(this);
  }
}

customElements.define('life-leaver', LifeLeaver);
