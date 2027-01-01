import { afterEach, describe, expect, it } from 'vitest';
import {
  content,
  fragment,
  instance,
  list,
  property,
  renderComponent,
  type Block,
  type PropertyHole,
  type Template,
} from '../src/generated.ts';
import { hydrate, renderToString } from '../src/index.ts';
import { signal, type Signal, subscribeTo } from '../src/signals.ts';
import {
  CONTENT,
  define,
  html,
  ONLY_PLACE,
  PLACE,
  toBrowser,
  toServer,
  VALUE,
  type Compiled,
} from './support/define.ts';
import { createHost, readHtml, watchErrors } from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

const MARK: PropertyHole = {
  kind: 'property',
  name: 'mark',
  server: 'nothing',
};

/** What the instances of the browser did. */
type Log = {
  /** The names whose text was computed since the last reset. */
  ran: string[];
  started: string[];
  ended: string[];
};

/** A page's log, its leaf component, and a way to make the components around it. */
const createParts = () => {
  const log: Log = { ran: [], started: [], ended: [] };
  const tick: Signal<number> = signal(0);
  // <li mark={name}>{name}</li>, which reads `tick` too.
  const leaf = define<{ name: string }>({
    template: html`<li${MARK}>${CONTENT}</li>`,
    view: ({ name }) => [undefined, name],
    connect(block, { name }) {
      property(block, MARK, () => name.value);
      content(block, () => {
        subscribeTo(tick);
        log.ran.push(name.value);
        return name.value;
      });
    },
    runtime({ name }) {
      log.started.push(name.value);
      return () => {
        log.ended.push(name.value);
      };
    },
  });
  const createOuter = (
    name: string,
    template: Template,
    view: () => readonly unknown[],
    connect: (block: Block) => void,
  ): Compiled<{}> =>
    define({
      template,
      view,
      connect,
      runtime() {
        log.started.push(name);
      },
    });
  return {
    log,
    createOuter,
    renderLeaf: (name: string) => render(leaf, { name }),
    useLeaf: (name: string) => instance(toBrowser(leaf), { name }),
    /** Writes `tick` and gives the names that ran, in alphabetical order. */
    findLive: () => {
      log.ran = [];
      tick.value += 1;
      return log.ran.toSorted();
    },
  };
};

const render = <P extends object>(component: Compiled<P>, props: P) =>
  renderComponent(toServer(component), props, ({ fallback }) => fallback);

describe('hydration of HTML that differs', () => {
  it('should render only the component again that differs', () => {
    const errors = watchErrors();
    const { log, createOuter, renderLeaf, useLeaf, findLive } = createParts();
    const page = createOuter(
      'page',
      html`<main><ul>${PLACE}</ul><ul>${PLACE}${PLACE}</ul></main>`,
      () => ['a', 'b', 'c'].map(renderLeaf),
      (block) => {
        content(block, useLeaf('a'));
        content(block, useLeaf('b'));
        content(block, useLeaf('c'));
      },
    );
    const host = createHost(
      renderToString(page.server, {}).replace('>b<', '>old<'),
    );
    const before = [...host.querySelectorAll('*')];
    const end = hydrate(page.browser, {}, host);
    const after = [...host.querySelectorAll('*')];
    expect(readHtml(host)).toBe(
      '<main><ul><li>a</li></ul><ul><li>b</li><li>c</li></ul></main>',
    );
    // The fifth is the `li` that differs.
    expect(after.map((element, index) => element === before[index])).toEqual([
      true,
      true,
      true,
      true,
      false,
      true,
    ]);
    expect(log.started).toEqual(['a', 'b', 'c', 'page']);
    expect(findLive()).toEqual(['a', 'b', 'c']);
    expect(errors).toHaveLength(1);
    // The dropped element gets no property that the server couldn't write.
    expect(Reflect.get(before[4]!, 'mark')).toBeUndefined();
    expect(
      [2, 4, 5].map((index): unknown => Reflect.get(after[index]!, 'mark')),
    ).toEqual(['a', 'b', 'c']);
    end();
    expect(log.ended.toSorted()).toEqual(['a', 'b', 'c']);
    expect(findLive()).toEqual([]);
  });

  it('should tell nothing of a part that is rendered again with the one outside', () => {
    const errors = watchErrors();
    const { createOuter, renderLeaf, useLeaf } = createParts();
    const field = define({
      template: html`<input${VALUE}>`,
      view: () => ['a'],
      connect(block) {
        property(block, VALUE, () => 'a');
      },
    });
    const section = createOuter(
      'section',
      html`<section>${PLACE}${PLACE}text</section>`,
      () => [render(field, {}), renderLeaf('b')],
      (block) => {
        content(block, instance(toBrowser(field), {}));
        content(block, useLeaf('b'));
      },
    );
    const host = createHost(
      renderToString(section.server, {})
        .replace('>b<', '>old<')
        .replace('text', 'other'),
    );
    const dropped = host.querySelector('input')!;
    let events = 0;
    dropped.value = 'typed';
    dropped.addEventListener('input', () => {
      events += 1;
    });
    hydrate(section.browser, {}, host);
    expect(readHtml(host)).toBe('<section><input><li>b</li>text</section>');
    expect(events).toBe(0);
    // The one of `section`, and not the one of the `li` inside it.
    expect(errors).toHaveLength(1);
  });

  it.each(['a list', 'a list inside a row'])(
    'should leave nothing of the rows that matched before in %s',
    (kind) => {
      const errors = watchErrors();
      const { log, createOuter, renderLeaf, useLeaf, findLive } = createParts();
      // The row has no root element of its own, so it can't be rendered again alone.
      const row = html`${PLACE}<hr>`;
      const outerRow = html`<div>${CONTENT}</div>`;
      const names = ['a', 'b', 'c'];
      const rows = names.map((name) => ({
        template: row,
        values: [renderLeaf(name)],
      }));
      const connectRows = (block: Block) => {
        list(
          block,
          () => names,
          (name) => name,
          (name) =>
            fragment(row, (inner) => {
              content(inner, useLeaf(name.peek()));
            }),
        );
      };
      const page = createOuter(
        'page',
        html`<main>${CONTENT}</main>`,
        () => [
          kind === 'a list' ? rows : [{ template: outerRow, values: [rows] }],
        ],
        (block) => {
          if (kind === 'a list') {
            connectRows(block);
          } else {
            list(
              block,
              () => [1],
              (key) => key,
              () => fragment(outerRow, connectRows),
            );
          }
        },
      );
      const expected = renderToString(page.server, {});
      const host = createHost(
        expected.replace('<li>c</li><hr>', '<li>c</li><br>'),
      );
      const end = hydrate(page.browser, {}, host);
      expect(readHtml(host)).toBe(expected);
      expect(log.started).toEqual(['a', 'b', 'c', 'page']);
      expect(findLive()).toEqual(['a', 'b', 'c']);
      expect(errors).toHaveLength(1);
      end();
      expect(log.ended.toSorted()).toEqual(['a', 'b', 'c']);
      expect(findLive()).toEqual([]);
    },
  );

  it.each([
    ['another text', 'old'],
    // New nodes of the component alone would be enough here, but only by chance.
    ['no text', ''],
  ])(
    'should render the component outside again when one without a root element has %s',
    (_, found) => {
      const errors = watchErrors();
      const { log, createOuter, renderLeaf, useLeaf, findLive } = createParts();
      const inner = createOuter(
        'inner',
        html`${PLACE}text`,
        () => [renderLeaf('b')],
        (block) => {
          content(block, useLeaf('b'));
        },
      );
      const outer = createOuter(
        'outer',
        html`<ol>${CONTENT}</ol>`,
        () => [render(inner, {})],
        (block) => {
          content(block, instance(toBrowser(inner), {}));
        },
      );
      const page = createOuter(
        'page',
        html`<main><ul>${CONTENT}</ul>${PLACE}</main>`,
        () => [renderLeaf('a'), render(outer, {})],
        (block) => {
          content(block, useLeaf('a'));
          content(block, instance(toBrowser(outer), {}));
        },
      );
      const expected = renderToString(page.server, {});
      const host = createHost(expected.replace('text', found));
      const before = [...host.querySelectorAll('*')];
      hydrate(page.browser, {}, host);
      expect(readHtml(host)).toBe(expected);
      // `main`, `ul` and its `li` stay, and `ol` and its `li` are new.
      expect(before.map((element) => element.isConnected)).toEqual([
        true,
        true,
        true,
        false,
        false,
      ]);
      expect(log.started).toEqual(['a', 'b', 'inner', 'outer', 'page']);
      expect(findLive()).toEqual(['a', 'b']);
      expect(errors).toHaveLength(1);
    },
  );

  it.each([
    ['a text in the place of a component', '<ul>a</ul>'],
    ['another root element', '<ol><li>a</li></ol>'],
    ['a node after the last one', '<ul><li>a</li></ul><br>'],
    ['nothing', ''],
  ])('should render the root again when the server has %s', (_, found) => {
    const errors = watchErrors();
    const { log, createOuter, renderLeaf, useLeaf, findLive } = createParts();
    const page = createOuter(
      'page',
      html`<ul>${PLACE}</ul>`,
      () => [renderLeaf('a')],
      (block) => {
        content(block, useLeaf('a'));
      },
    );
    const host = createHost(found);
    const old = host.firstChild;
    const end = hydrate(page.browser, {}, host);
    expect(readHtml(host)).toBe('<ul><li>a</li></ul>');
    expect(old?.isConnected ?? false).toBe(false);
    expect(log.started).toEqual(['a', 'page']);
    expect(findLive()).toEqual(['a']);
    expect(errors).toHaveLength(1);
    end();
    expect(log.ended).toEqual(['a']);
    expect(host.childNodes).toHaveLength(0);
  });

  it('should render the host again when the root has no element of its own', () => {
    const errors = watchErrors();
    const { log, createOuter, renderLeaf, useLeaf, findLive } = createParts();
    const page = createOuter(
      'page',
      ONLY_PLACE,
      () => [[renderLeaf('a'), renderLeaf('b')]],
      (block) => {
        list(
          block,
          () => ['a', 'b'],
          (name) => name,
          (name) => useLeaf(name.peek()),
        );
      },
    );
    const host = createHost('<li>a</li>');
    hydrate(page.browser, {}, host);
    expect(readHtml(host)).toBe('<li>a</li><li>b</li>');
    expect(log.started).toEqual(['a', 'b', 'page']);
    expect(findLive()).toEqual(['a', 'b']);
    expect(errors).toHaveLength(1);
  });
});
