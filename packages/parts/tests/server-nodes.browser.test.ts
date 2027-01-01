import { afterEach, describe, expect, it } from 'vitest';
import {
  ContentPart,
  ListPart,
  Mismatch,
  renderToString,
  ServerCursor,
  ServerNodes,
  type Template,
} from '../src/index.ts';
import { CASES } from './support/cases.ts';
import { attribute, CONTENT, PLACE, unwritten } from './support/holes.ts';
import { createLog, Instance, type Item } from './support/instance.ts';
import {
  areSameNodes,
  countElementChanges,
  createHost,
  describeNodes,
  html,
  hydrate,
  hydrateServer,
  listElements,
  parseServer,
  renderFresh,
} from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

class OwnAttribute extends HTMLElement {
  connectedCallback(): void {
    this.tabIndex = 0;
  }
}

customElements.define('own-attribute', OwnAttribute);

/** Keeps what was written into its property. */
class CountedData extends HTMLElement {
  written: unknown[] = [];

  get data(): unknown {
    return this.written.at(-1);
  }

  set data(value: unknown) {
    this.written.push(value);
  }
}

customElements.define('counted-data', CountedData);

/** Replaces the server's element when it doesn't match. */
function createRepairedRow(item: Item, server?: ServerCursor): Instance {
  // The cursor moves, and this is where the row starts.
  const start = server!.next!;

  try {
    return new Instance(item, createLog(), server);
  } catch {
    const row = new Instance(item, createLog());
    start.replaceWith(row.nodes.root!);
    return row;
  }
}

const BOLD = html`<b>${CONTENT}</b>`;
const bold = (text: string): Item => ({
  template: BOLD,
  values: [text],
  key: text,
});

describe('ServerNodes', () => {
  it.each(CASES)('should change no element for %s', (_, template, values) => {
    const item = { template, values };
    const host = parseServer(item);
    const elements = listElements(host);
    expect(
      countElementChanges(host, () => {
        hydrate(host, item);
      }),
    ).toBe(0);
    expect(areSameNodes(listElements(host), elements)).toBe(true);
    expect(describeNodes(host)).toEqual(describeNodes(parseServer(item)));
  });

  it("should give the server's element as the root", () => {
    const { host, instance } = hydrateServer(bold('a'));
    expect(instance.nodes.root).toBe(host.firstElementChild);
  });

  it('should hydrate an element that gives itself an attribute', () => {
    const item: Item = {
      template: html`<own-attribute${attribute('id')}>${CONTENT}</own-attribute>`,
      values: ['a', 'b'],
    };
    const { host } = hydrateServer(item);
    expect(host.innerHTML).toBe(
      '<own-attribute id="a" tabindex="0">b</own-attribute>',
    );
    expect(describeNodes(renderFresh(item).host, ['tabindex'])).toEqual(
      describeNodes(createHost('<own-attribute id="a">b</own-attribute>'), [
        'tabindex',
      ]),
    );
  });

  it('should not compare static attributes', () => {
    const host = createHost('<p class="b">x</p>');
    hydrate(host, {
      template: html`<p class="a">${CONTENT}</p>`,
      values: ['x'],
    });
    expect(host.innerHTML).toBe('<p class="b">x</p>');
  });

  it('should hydrate an element with a declarative shadow root', () => {
    const item: Item = {
      template: html`<div>a${PLACE}<b></b></div>`,
      values: ['x'],
    };
    const host = createHost();
    host.setHTMLUnsafe(
      renderToString(item).replace(
        '<div>',
        '<div><template shadowrootmode="open"><slot></slot></template>',
      ),
    );
    expect(host.firstElementChild!.shadowRoot).not.toBeNull();
    const { instance } = hydrate(host, item);
    instance.update({ ...item, values: ['y'] });
    expect(host.innerHTML).toBe('<div>ay<b></b></div>');
  });

  it('should hydrate a long text, and replace all of it', () => {
    const template = html`<p>a${PLACE}${PLACE}</p>`;
    const { host, instance } = hydrateServer({
      template,
      values: ['0123456789'.repeat(20_000), 'b'],
    });
    expect(host.textContent).toHaveLength(200_002);
    instance.update({ template, values: ['x', 'c'] });
    expect(host.textContent).toBe('axc');
  });

  it('should hydrate a long text of the template', () => {
    const text = 'x'.repeat(200_000);
    const template: Template = {
      chunks: [`<p>${text}`, `${text}</p>`],
      holes: [PLACE],
    };
    const { host, instance } = hydrateServer({ template, values: ['b'] });
    instance.update({ template, values: ['c'] });
    expect(host.textContent).toBe(`${text}c${text}`);
  });
});

describe('Mismatch', () => {
  const template = html`<i${unwritten('data')}></i><p${attribute('title')}>a${PLACE}<b></b><!--c--></p>d${PLACE}`;
  const values = [5, 't', 'x', 'y'];
  const empty = [5, 't', null, 'y'];
  const list = [5, 't', [bold('1'), bold('2')], 'y'];
  const group = [5, 't', bold('1'), 'y'];

  it.each([
    [
      'an attribute has another value',
      values,
      '<i></i><p title="u">ax<b></b><!--c--></p>dy',
    ],
    ['an attribute is missing', values, '<i></i><p>ax<b></b><!--c--></p>dy'],
    [
      'an attribute should be missing',
      [5, null, 'x', 'y'],
      '<i></i><p title="t">ax<b></b><!--c--></p>dy',
    ],
    [
      'a text of the template is another one',
      values,
      '<i></i><p title="t">bx<b></b><!--c--></p>dy',
    ],
    [
      'a text of a place is another one',
      values,
      '<i></i><p title="t">az<b></b><!--c--></p>dy',
    ],
    ['a text is shorter', values, '<i></i><p title="t">a<b></b><!--c--></p>dy'],
    [
      'a text is longer',
      values,
      '<i></i><p title="t">axz<b></b><!--c--></p>dy',
    ],
    [
      'a text is where nothing should be',
      empty,
      '<i></i><p title="t">ax<b></b><!--c--></p>dy',
    ],
    [
      'an element has another name',
      values,
      '<i></i><p title="t">ax<u></u><!--c--></p>dy',
    ],
    ['an element is missing', values, '<i></i><p title="t">ax<!--c--></p>dy'],
    [
      'an element is where nothing should be',
      empty,
      '<i></i><p title="t">a<i></i><b></b><!--c--></p>dy',
    ],
    [
      'an element has a child too many',
      values,
      '<i></i><p title="t">ax<b><i></i></b><!--c--></p>dy',
    ],
    [
      'an element has a last child too many',
      values,
      '<i></i><p title="t">ax<b></b><!--c--><i></i></p>dy',
    ],
    ['a comment is missing', values, '<i></i><p title="t">ax<b></b></p>dy'],
    [
      'a row is missing',
      list,
      '<i></i><p title="t">a<b>1</b><b></b><!--c--></p>dy',
    ],
    [
      'there is a row too many',
      list,
      '<i></i><p title="t">a<b>1</b><b>2</b><b>3</b><b></b><!--c--></p>dy',
    ],
    ['a template is missing', group, '<i></i><p title="t">a<!--c--></p>dy'],
    [
      'the last root is missing',
      values,
      '<i></i><p title="t">ax<b></b><!--c--></p>d',
    ],
    [
      'there is a root too many',
      values,
      '<i></i><p title="t">ax<b></b><!--c--></p>dy<i></i>',
    ],
  ])('should be thrown when %s', (_, current, server) => {
    const host = createHost(server);
    const before = host.innerHTML;
    const changes = countElementChanges(host, () => {
      expect(() => hydrate(host, { template, values: current })).toThrow(
        Mismatch,
      );
    });
    expect(changes).toBe(0);
    expect(host.innerHTML.replaceAll('<!---->', '')).toBe(before);
    expect(host.querySelector('i')).not.toHaveProperty('data');
  });

  it('should name what was expected and found', () => {
    expect(() => hydrate(createHost('<i></i>'), bold('a'))).toThrow(
      'Expected <b>, found I',
    );
  });

  it('should be repaired by the group that it happens in', () => {
    const cursor = new ServerCursor(
      createHost('a<b>1</b><b>x<i></i></b><b>3</b>c'),
    );
    const host = document.body.firstElementChild!;
    const [first, , third] = host.children;
    const nodes = new ServerNodes(html`a${PLACE}c`, cursor);
    const list = new ListPart<Item>(
      nodes.place(),
      ({ key }) => key,
      createRepairedRow,
    );
    list.hydrate([bold('1'), bold('2'), bold('3')], cursor);
    nodes.end();
    cursor.finish();
    expect(host.innerHTML).toBe('a<b>1</b><b>2</b><b>3</b>c');
    expect(host.children[0]).toBe(first);
    expect(host.children[2]).toBe(third);
  });
});

describe('a property without HTML in a repaired group', () => {
  it('should be set once on each element that stays', () => {
    const template = html`<counted-data${unwritten('data')}>${CONTENT}</counted-data>`;
    const create = (text: string): Item => ({
      template,
      values: [text, text],
      key: text,
    });
    const host = parseServer({
      template: html`${PLACE}`,
      values: [[create('1'), create('x'), create('3')]],
    });
    const old = host.children[1] as CountedData;
    const cursor = new ServerCursor(host);
    const nodes = new ServerNodes(html`${PLACE}`, cursor);
    const list = new ListPart<Item>(
      nodes.place(),
      ({ key }) => key,
      createRepairedRow,
    );
    list.hydrate([create('1'), create('2'), create('3')], cursor);
    nodes.end();
    cursor.finish();
    expect(
      Array.from(host.children, (element) => (element as CountedData).written),
    ).toEqual([['1'], ['2'], ['3']]);
    expect(old.isConnected).toBe(false);
    expect(old.written).toEqual([]);
  });
});

describe('ContentPart', () => {
  it('should give its function the cursor only during hydration', () => {
    const calls: unknown[] = [];
    const cursor = new ServerCursor(createHost('<b>1</b>'));
    const nodes = new ServerNodes(html`${PLACE}`, cursor);
    const part = new ContentPart(nodes.place());
    part.hydrate((server) => {
      calls.push(server);
      return new Instance(bold('1'), createLog(), server);
    }, cursor);
    nodes.end();
    cursor.finish();
    part.write((server) => {
      calls.push(server);
      return new Instance(bold('2'), createLog(), server);
    });
    expect(calls).toEqual([cursor, undefined]);
  });
});
