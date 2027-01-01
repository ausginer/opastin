import {
  renderToString,
  ServerCursor,
  type Hole,
  type Template,
} from '../../src/index.ts';
import { createLog, Instance, type Item, type Log } from './instance.ts';

/** A group in the document, with what its parts told. */
export type Rendered = Readonly<{
  host: HTMLElement;
  instance: Instance;
  log: Log;
}>;

export function createHost(html = ''): HTMLElement {
  const host = document.createElement('div');
  document.body.append(host);
  host.innerHTML = html;
  return host;
}

/** The server's HTML, as the browser's parser reads it. */
export function parseServer(item: Item): HTMLElement {
  return createHost(renderToString(item));
}

export function renderFresh(item: Item): Rendered {
  const host = createHost();
  const log = createLog();
  const instance = new Instance(item, log);
  host.append(instance.nodes.root!);
  return { host, instance, log };
}

export function hydrate(host: HTMLElement, item: Item): Rendered {
  const log = createLog();
  const cursor = new ServerCursor(host);
  const instance = new Instance(item, log, cursor);
  cursor.finish();
  return { host, instance, log };
}

export function hydrateServer(item: Item): Rendered {
  return hydrate(parseServer(item), item);
}

/** A template from its static HTML, with a hole at each interpolation. */
export function html(
  chunks: TemplateStringsArray,
  ...holes: readonly Hole[]
): Template {
  return { chunks, holes };
}

// Properties that a form element has beside its attributes and its text.
const LIVE_PROPERTIES: Readonly<Record<string, readonly string[]>> = {
  input: ['value', 'checked'],
  textarea: ['value'],
};

/**
 * Describes child nodes for a comparison of two trees. The comments of empty
 * places are left out, and neighboring texts are joined. A form element's live
 * properties stand for the attributes and the text that set them at first.
 *
 * @param ignored - The attributes that an element gives itself.
 */
export function describeNodes(
  parent: Node,
  ignored: readonly string[] = [],
): unknown[] {
  const nodes: unknown[] = [];

  for (const node of parent.childNodes) {
    if (node instanceof Text) {
      // An empty text node stays visible, because it isn't an empty place.
      if (typeof nodes.at(-1) === 'string' && node.data) {
        nodes.push(`${String(nodes.pop())}${node.data}`);
      } else {
        nodes.push(node.data);
      }
    } else if (node instanceof Element) {
      const live = LIVE_PROPERTIES[node.localName] ?? [];
      nodes.push({
        name: node.localName,
        namespace: node.namespaceURI,
        attributes: Object.fromEntries(
          Array.from(node.attributes, ({ name, value }) => [name, value])
            .filter(
              ([name]) => !live.includes(name!) && !ignored.includes(name!),
            )
            .toSorted(([a], [b]) => (a! < b! ? -1 : 1)),
        ),
        properties: live.map(
          (name) => (node as Element & Record<string, unknown>)[name],
        ),
        children:
          node.localName === 'textarea' ? [] : describeNodes(node, ignored),
      });
    } else if (!(node instanceof Comment) || node.data) {
      nodes.push(`<${node.nodeName}>${node.nodeValue}`);
    }
  }

  return nodes;
}

/** Whether both lists have the same nodes. `toEqual` also accepts equal ones. */
export function areSameNodes(
  actual: ReadonlyArray<Node | undefined>,
  expected: ReadonlyArray<Node | undefined>,
): boolean {
  return (
    actual.length === expected.length &&
    actual.every((node, index) => node === expected[index])
  );
}

/** Every element inside, in document order. */
export function listElements(root: Element): Element[] {
  return [...root.querySelectorAll('*')];
}

/** The comments inside. Each marks an empty place. */
export function countComments(root: Element): number {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_COMMENT);
  let count = 0;

  while (walker.nextNode()) {
    count += 1;
  }

  return count;
}

/**
 * Runs an action and counts what it changed in the host: added, removed and moved
 * elements, and written attributes.
 */
export function countElementChanges(
  host: HTMLElement,
  action: () => void,
): number {
  const observer = new MutationObserver(() => {});
  observer.observe(host, { attributes: true, childList: true, subtree: true });
  action();
  const records = observer.takeRecords();
  observer.disconnect();
  return records.filter(
    ({ type, addedNodes, removedNodes }) =>
      type === 'attributes' ||
      [...addedNodes, ...removedNodes].some((node) => node instanceof Element),
  ).length;
}
