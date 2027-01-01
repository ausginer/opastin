import { onTestFinished } from 'vitest';
import {
  hydrate,
  mount,
  renderToString,
  type Component,
  type RenderOptions,
} from '../../src/index.ts';
import type { Compiled } from './define.ts';

export type Rendered = Readonly<{ host: HTMLElement; end: () => void }>;

/** The two ways in which a component gets to the page. */
export type Render = <P extends object>(
  component: Compiled<P>,
  props: P,
  options?: RenderOptions,
) => Rendered;

export function createHost(html = ''): HTMLElement {
  const host = document.createElement('div');
  document.body.append(host);
  host.innerHTML = html;
  return host;
}

export const renderFresh: Render = ({ browser }, props, options) => {
  const host = createHost('old');
  return { host, end: mount(browser, props, host, options) };
};

/** Hydrates the server's HTML, as the browser's parser reads it. */
export const renderHydrated: Render = ({ server, browser }, props, options) => {
  const host = createHost(renderToString(server, props, options));
  return { host, end: hydrate(browser, props, host, options) };
};

export const WAYS: ReadonlyArray<readonly [name: string, render: Render]> = [
  ['fresh', renderFresh],
  ['hydrated', renderHydrated],
];

/** What the server's HTML for the same values is, after the parser has read it. */
export function describeServer<P extends object>(
  server: Component<P>,
  props: P,
  options?: RenderOptions,
): unknown[] {
  const template = document.createElement('div');
  template.innerHTML = renderToString(server, props, options);
  return describeNodes(template);
}

/**
 * Describes child nodes for a comparison of two trees. The comments of empty places
 * are left out, neighboring texts are joined, and the value of a field stands for its
 * attribute.
 */
export function describeNodes(parent: Node): unknown[] {
  const nodes: unknown[] = [];

  for (const node of parent.childNodes) {
    if (node instanceof Text) {
      if (typeof nodes.at(-1) === 'string') {
        nodes.push(`${String(nodes.pop())}${node.data}`);
      } else {
        nodes.push(node.data);
      }
    } else if (node instanceof Element) {
      const attributes = Array.from(
        node.attributes,
        ({ name, value }) => `${name}=${value}`,
      )
        .filter(
          (attribute) =>
            !(node instanceof HTMLInputElement) ||
            !/^(?:value|checked)=/u.test(attribute),
        )
        .toSorted();
      nodes.push([
        node.localName,
        attributes,
        node instanceof HTMLInputElement ? [node.value, node.checked] : [],
        describeNodes(node),
      ]);
    } else if (!(node instanceof Comment) || node.data) {
      nodes.push(`<${node.nodeName}>`);
    }
  }

  return nodes;
}

/** The HTML without the comments of empty places. */
export function readHtml(host: Element): string {
  return host.innerHTML.replaceAll('<!---->', '');
}

/** Every element inside, in document order. */
export function listElements(root: Element): Element[] {
  return [...root.querySelectorAll('*')];
}

/** Whether both lists have the same elements. `toEqual` also accepts equal ones. */
export function areSame(
  actual: readonly unknown[],
  expected: readonly unknown[],
): boolean {
  return (
    actual.length === expected.length &&
    actual.every((value, index) => value === expected[index])
  );
}

/** Runs an action and counts the element and attribute changes in the host. */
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

/** Collects the messages that `reportError` gives to `window` during the test. */
export function watchErrors(): string[] {
  const messages: string[] = [];
  const controller = new AbortController();
  onTestFinished(() => {
    controller.abort();
  });
  window.addEventListener(
    'error',
    (event) => {
      // The test runner would take it for an error of the test.
      event.preventDefault();
      event.stopImmediatePropagation();
      messages.push((event.error as Error).message);
    },
    { capture: true, signal: controller.signal },
  );
  return messages;
}
