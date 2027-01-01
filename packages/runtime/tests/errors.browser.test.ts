import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
import {
  content,
  fragment,
  instance,
  list,
  property,
  type Block,
  type PropertyHole,
  type Template,
} from '../src/generated.ts';
import { effect, hydrate, mount } from '../src/index.ts';
import { batch, engineEffect, signal, subscribeTo } from '../src/signals.ts';
import {
  CONTENT,
  define,
  html,
  ONLY_PLACE,
  PLACE,
  toBrowser,
  VALUE,
  type Compiled,
} from './support/define.ts';
import {
  areSame,
  createHost,
  listElements,
  readHtml,
  renderFresh,
  watchErrors,
} from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

const P = html`<p>${CONTENT}</p>`;

const fail = (message: string): never => {
  throw new Error(message);
};

/** A component that only the browser renders. */
const defineView = (
  template: Template,
  connect: (block: Block) => void,
): Compiled<{}> => define({ template, view: () => [], connect });

/**
 * Rows that read `tick`. A row whose number is negative fails before, so that `tick`
 * doesn't make its list try it again.
 */
const createRows = (ids: () => readonly number[]) => {
  const tick = signal(0);
  const log = { ran: [] as number[], starts: 0 };
  const row = define<{ id: number }>({
    template: html`<li>${CONTENT}</li>`,
    view: () => [],
    connect(block, { id }) {
      content(block, () => {
        if (id.value < 0) {
          fail('row');
        }

        subscribeTo(tick);
        log.ran.push(id.value);
        return id.value;
      });
    },
    runtime() {
      log.starts += 1;
    },
  });
  const page = defineView(html`<ul>${CONTENT}</ul>`, (block) => {
    list(
      block,
      ids,
      (id) => id,
      (id) => instance(toBrowser(row), { id: () => id.value }),
    );
  });
  /** The rows whose effects are alive. */
  const findLive = () => {
    log.ran = [];
    tick.value += 1;
    return log.ran;
  };
  return { page, log, findLive };
};

describe('an error in the first render', () => {
  it('should leave mount from a view, and end what was made', () => {
    const { page, log, findLive } = createRows(() => [1, 2, -3]);
    const host = createHost('old');
    expect(() => {
      mount(page.browser, {}, host);
    }).toThrow('row');
    expect(host.innerHTML).toBe('old');
    expect(findLive()).toEqual([]);
    expect(log.starts).toBe(0);
  });

  it('should leave mount from init', () => {
    const page = define({
      template: P,
      init: () => fail('init'),
      view: () => [],
      connect() {},
    });
    const host = createHost('old');
    expect(() => {
      mount(page.browser, {}, host);
    }).toThrow('init');
    expect(host.innerHTML).toBe('old');
  });

  it('should leave hydrate from the third row, and end what was made', () => {
    const errors = watchErrors();
    const { page, log, findLive } = createRows(() => [1, 2, -3]);
    const html = '<ul><li>1</li><li>2</li><li>-3</li></ul>';
    const host = createHost(html);
    expect(() => {
      hydrate(page.browser, {}, host);
    }).toThrow('row');
    expect(readHtml(host)).toBe(html);
    expect(findLive()).toEqual([]);
    expect(log.starts).toBe(0);
    expect(errors).toEqual([]);
  });

  describe('after a repair', () => {
    const text = (value: string) =>
      instance(
        toBrowser(
          defineView(P, (block) => {
            content(block, value);
          }),
        ),
        {},
      );
    const broken = instance(
      toBrowser(
        define({
          template: P,
          init: () => fail('init'),
          view: () => [],
          connect() {},
        }),
      ),
      {},
    );
    const nested = instance(
      toBrowser(
        defineView(html`<section>${PLACE}${PLACE}</section>`, (block) => {
          content(block, text('new'));
          content(block, 'same');
        }),
      ),
      {},
    );

    it.each([
      ['one component', '<main><p>old</p><p>b</p></main>', text('new')],
      [
        'a component inside another one that is repaired too',
        '<main><section><p>old</p>other</section><p>b</p></main>',
        nested,
      ],
      // The `b` is in no component that has one root element.
      [
        'one component, and a second attempt of the host',
        '<p>old</p><i></i><p>b</p>',
        text('new'),
      ],
    ])(
      'should leave hydrate, and leave the elements of the server after the repair of %s',
      (_, found, first) => {
        const errors = watchErrors();
        const isHost = found.startsWith('<p>');
        const page = defineView(
          isHost
            ? html`${PLACE}<b></b>${PLACE}`
            : html`<main>${PLACE}${PLACE}</main>`,
          (block) => {
            content(block, first);
            content(block, broken);
          },
        );
        const host = createHost(found);
        const before = listElements(host);
        expect(() => {
          hydrate(page.browser, {}, host);
        }).toThrow('init');
        expect(readHtml(host)).toBe(found);
        expect(areSame(listElements(host), before)).toBe(true);
        expect(errors).toEqual([]);
      },
    );
  });
});

describe('a later error', () => {
  it('should be reported, and the place should show the next value', () => {
    const errors = watchErrors();
    const text = signal<string | null>('a');
    const { host } = renderFresh(
      defineView(html`<p>${CONTENT}</p><b>${CONTENT}</b>`, (block) => {
        content(block, () => text.value!.toUpperCase());
        content(block, () => String(text.value));
      }),
      {},
    );
    // An error here would end the test.
    text.value = null;
    expect(errors).toHaveLength(1);
    expect(readHtml(host)).toBe('<p>A</p><b>null</b>');
    text.value = 'b';
    expect(readHtml(host)).toBe('<p>B</p><b>b</b>');
    expect(errors).toHaveLength(1);
  });

  it('should leave what a condition shows when the new branch fails', () => {
    const errors = watchErrors();
    const step = signal(0);
    const isBroken = signal(true);
    const tick = signal(0);
    let runs = 0;
    const { host } = renderFresh(
      defineView(ONLY_PLACE, (block) => {
        const first = fragment(P, (inner) => {
          content(inner, () => `first ${tick.value}`);
        });
        const second = fragment(html`<p>${PLACE}${PLACE}</p>`, (inner) => {
          content(inner, () => {
            runs += 1;
            return tick.value;
          });
          content(inner, () => (isBroken.value ? fail('branch') : ' second'));
        });
        content(block, () => (step.value > 0 ? second : first));
      }),
      {},
    );
    step.value = 1;
    expect(errors).toEqual(['branch']);
    runs = 0;
    tick.value = 1;
    expect(runs).toBe(0);
    expect(readHtml(host)).toBe('<p>first 1</p>');
    isBroken.value = false;
    step.value = 2;
    expect(readHtml(host)).toBe('<p>1 second</p>');
    expect(errors).toEqual(['branch']);
  });

  it('should leave the rows when a new row fails after another new one', () => {
    const errors = watchErrors();
    const ids = signal<readonly number[]>([1]);
    const { page, log, findLive } = createRows(() => ids.value);
    const { host } = renderFresh(page, {});
    ids.value = [1, 2, -1];
    expect(errors).toEqual(['row']);
    expect(readHtml(host)).toBe('<ul><li>1</li></ul>');
    expect(findLive()).toEqual([1]);
    expect(log.starts).toBe(1);
    ids.value = [3, 1];
    expect(readHtml(host)).toBe('<ul><li>3</li><li>1</li></ul>');
    expect(log.starts).toBe(2);
  });

  it('should be reported from the setter of a property that waits', () => {
    const errors = watchErrors();
    const value = signal('a');
    const hole: PropertyHole = {
      kind: 'property',
      name: 'value',
      server: 'nothing',
      editable: true,
    };
    const { host } = renderFresh(
      defineView(html`<errors-field${hole}></errors-field>`, (block) => {
        property(block, hole, () => value.value);
      }),
      {},
    );
    value.value = 'broken';
    value.value = 'b';
    expect(errors).toEqual(['setter']);
    expect((host.firstElementChild as ErrorsField).value).toBe('b');
  });
});

describe('an error of runtime', () => {
  it.each([
    'runtime',
    'the returned function',
    'an effect',
    'the cleanup of an effect',
  ])(
    'should be reported from %s, and the other instance should work',
    (place) => {
      const errors = watchErrors();
      const isOn = signal(true);
      const tick = signal(0);
      const ticks: string[] = [];
      const child = define<{ name: string }>({
        template: P,
        view: () => [],
        connect(block, { name }) {
          content(block, () => name.value);
        },
        runtime({ name }) {
          const failAt = (here: string) => {
            if (name.value === 'broken' && here === place) {
              fail(here);
            }
          };
          effect(() => {
            ticks.push(`${name.value} ${tick.value}`);
          });
          effect(() => {
            failAt('an effect');
            return () => {
              failAt('the cleanup of an effect');
            };
          });
          failAt('runtime');
          return () => {
            failAt('the returned function');
          };
        },
      });
      const { host } = renderFresh(
        defineView(html`<div>${PLACE}${PLACE}</div>`, (block) => {
          const broken = instance(toBrowser(child), { name: 'broken' });
          content(block, () => isOn.value && broken);
          content(block, instance(toBrowser(child), { name: 'good' }));
        }),
        {},
      );
      expect(readHtml(host)).toBe('<div><p>broken</p><p>good</p></div>');
      isOn.value = false;
      tick.value = 1;
      expect(errors).toEqual([place]);
      expect(ticks).toEqual(['broken 0', 'good 0', 'good 1']);
      expect(readHtml(host)).toBe('<div><p>good</p></div>');
    },
  );

  it('should not reach the code that writes the signal of an effect', () => {
    const errors = watchErrors();
    const text = signal<string | null>('a');
    const end = effect(() => {
      if (text.value === null) {
        fail('effect');
      }
    });
    text.value = null;
    expect(errors).toHaveLength(1);
    end();
  });
});

describe('an error of an effect', () => {
  /** An effect that fails while the text is `null`, and another one that gives the text. */
  const createEffects = () => {
    const text = signal<string | null>('a');
    const given = signal<string | null>('a');
    const end = effect(() => {
      if (text.value === null) {
        fail('effect');
      }
    });
    const endLink = effect(() => {
      text.value = given.value;
    });
    onTestFinished(() => {
      end();
      endLink();
    });
    return { text, given, end };
  };

  it('should not be reported when it runs again in the same update', () => {
    const errors = watchErrors();
    const { text, given } = createEffects();
    batch(() => {
      given.value = 'b';
      text.value = null;
    });
    expect(text.value).toBe('b');
    expect(errors).toEqual([]);
  });

  it('should not be reported when it ends in the same update', () => {
    const errors = watchErrors();
    const { text, end } = createEffects();
    const endLater = engineEffect(() => {
      if (text.value === null) {
        end();
      }
    });
    text.value = null;
    expect(errors).toEqual([]);
    endLater();
  });

  it('should be reported once when it fails again in the same update', () => {
    const errors = watchErrors();
    const { text, given } = createEffects();
    given.value = null;
    given.value = 'b';
    errors.length = 0;
    batch(() => {
      given.value = null;
      text.value = null;
    });
    expect(errors).toEqual(['effect']);
  });

  it('should wait for the end of its update when a field was written in the last one', () => {
    const errors = watchErrors();
    const value = signal('a');
    const given = signal<string | null>(null);
    const text = signal<string | null>(null);
    renderFresh(
      defineView(html`<input${VALUE}>`, (block) => {
        property(block, VALUE, () => value.value);
      }),
      {},
    );
    value.value = 'b';
    const endLink = engineEffect(() => {
      text.value = given.value;
    });
    let end = () => {};
    batch(() => {
      end = effect(() => {
        if (text.value === null) {
          fail('effect');
        }
      });
      given.value = 'a';
    });
    expect(errors).toEqual([]);
    end();
    endLink();
  });
});

class ErrorsField extends HTMLElement {
  #value = '';

  get value(): string {
    return this.#value;
  }

  set value(value: string) {
    if (value === 'broken') {
      throw new Error('setter');
    }

    this.#value = value;
  }
}

customElements.define('errors-field', ErrorsField);
