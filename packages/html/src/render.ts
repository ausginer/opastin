/* eslint-disable @typescript-eslint/no-unsafe-function-type */ import { Signal } from '@preact/signals-core';
import { type Directive, isDirective } from './directive.js';
import { isTemplateResult, type TemplateResult } from './html.js';
import {
  type CustomElement,
  isSignal,
  observe,
  type Observer,
  type Unsubscribe,
  type Values,
  walkTree,
} from './utils.js';

type TemplateData = readonly [element: HTMLTemplateElement, values: Values];

const TEMPLATES = new WeakMap<TemplateStringsArray, TemplateData>();
const ID_PATTERN = /(\{\{opastin-([a-z0-9-]+)\}\})/dgiu;

function assert(
  condition: boolean,
  expected: string,
  actual: string,
): asserts condition {
  if (!condition) {
    throw new TypeError(`Expected type: ${expected}, but got: ${actual}`);
  }
}

function createObserver(node: ParentNode, callback: () => void) {
  return (record: MutationRecord) => {
    if (
      record.removedNodes
        .values()
        .flatMap((n) => walkTree(n, NodeFilter.SHOW_ELEMENT))
        .some((n) => n === node)
    ) {
      callback();
    }
  };
}

function bindDirective(directive: Directive, host: Node) {
  const disconnectable = directive.call(host);
  if (disconnectable) {
    return () => disconnectable.hostDisconnected?.();
  }
}

function bind(
  attribute: Attr,
  value: unknown,
  update: (value: unknown) => void = () => {},
  keep = false,
) {
  const host = attribute.ownerElement!;
  let result: Unsubscribe | undefined;

  if (isDirective(value)) {
    result = bindDirective(value, attribute);
  } else if (isSignal(value)) {
    result = value.subscribe(update);
  } else {
    update(value);
  }

  if (!keep) {
    host.removeAttribute(attribute.name);
  }

  return result ? createObserver(host, result) : undefined;
}

function bindAttribute(attribute: Attr, value: unknown) {
  const host = attribute.ownerElement as CustomElement;
  const { name } = attribute;

  // In-element directive binding.
  if (ID_PATTERN.test(name)) {
    assert(isDirective(value), 'Directive', typeof value);
    return bind(attribute, value);
  }

  // Value attribute binding:
  //
  // @example
  // ```ts
  // const value = signal('str');
  // html`<input .value=${value}>`;
  // ```
  if (name.startsWith('.')) {
    const _name = name.substring(1);

    return bind(attribute, value, (v) => {
      host[_name] = v;
    });
  }

  // Boolean attribute binding:
  //
  // @example
  // ```ts
  // const isOpen = signal(false);
  // html`<dialog ?open=${isOpen}></dialog>`;
  // ```
  if (name.startsWith('?')) {
    const _name = name.substring(1);

    return bind(attribute, value, (v) => {
      if (v) {
        host.setAttribute(_name, '');
      } else {
        host.removeAttribute(_name);
      }
    });
  }

  // Event attribute binding:
  //
  // @example
  // ```ts
  // const onClick = signal(() => {});
  // html`<button @click=${onClick}></button>`;
  // ```
  if (name.startsWith('@')) {
    const _name = name.substring(1);

    const listenerObject: EventListenerObject = {
      handleEvent(_: Event) {},
    };

    host.addEventListener(_name, listenerObject);

    return bind(attribute, value, (v) => {
      assert(typeof v === 'function', 'function', typeof v);
      listenerObject.handleEvent = v as EventListenerObject['handleEvent'];
    });
  }

  // Default attribute binding:
  //
  // @example
  // ```ts
  // const id = signal('str');
  // html`<div id=${id}></div>`;
  // ```
  return bind(
    attribute,
    value,
    (v) => {
      attribute.value = String(v);
    },
    true,
  );
}

function bindText(
  node: Text,
  // eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
  value: unknown,
) {
  assert(
    isDirective(value) || isTemplateResult(value) || isSignal(value),
    'Directive, Signal or TemplateResult',
    typeof value,
  );

  const id = node.data.trim();
  const host = node.parentNode!;
  let replaceableChildren: Node[] = [];

  const comment = document.createComment(id);
  host.replaceChild(comment, node);

  if (isTemplateResult(value)) {
    render(value, host, {
      renderer(fragment) {
        replaceableChildren = Array.from(fragment.children);
        comment.after(fragment);
      },
    });

    return undefined;
  }

  let unsubscribe: Unsubscribe | undefined;

  if (isDirective(value)) {
    unsubscribe = bindDirective(value, host);
  } else {
    value.subscribe((v) => {
      replaceableChildren.forEach((el) => host.removeChild(el));

      if (isTemplateResult(v)) {
        render(v, host, {
          renderer(fragment) {
            replaceableChildren = Array.from(fragment.children);
            comment.after(fragment);
          },
        });
      } else if (v != null) {
        // eslint-disable-next-line @typescript-eslint/no-base-to-string
        const textNode = document.createTextNode(String(v));
        replaceableChildren = [textNode];
        comment.after(textNode);
      } else {
        replaceableChildren = [];
      }
    });
  }

  return unsubscribe ? createObserver(host, unsubscribe) : undefined;
}

function defaultRenderer(fragment: DocumentFragment, container: ParentNode) {
  container.replaceChildren(fragment);
}

export type RenderOptions = Readonly<{
  host?: object;
  renderer?(fragment: DocumentFragment, container: ParentNode): void;
}>;

function getTemplate({ strings, values }: TemplateResult) {
  if (!TEMPLATES.has(strings)) {
    const template = document.createElement('template');

    let str = '';
    const map: Record<string, unknown> = {};

    for (let i = 0; i < strings.length; i++) {
      const string = strings[i];
      const value = values[i];

      if (
        value instanceof Signal ||
        isDirective(value) ||
        isTemplateResult(value) ||
        typeof value === 'function'
      ) {
        const id = `{{opastin-${crypto.randomUUID().substring(12)}}}`;
        str += string + id;
        map[id] = value;
      } else {
        // eslint-disable-next-line @typescript-eslint/no-base-to-string,@typescript-eslint/restrict-plus-operands
        str += string + (value ?? '');
      }
    }

    template.innerHTML = str;

    for (const node of walkTree(template.content, NodeFilter.SHOW_TEXT)) {
      let match: RegExpExecArray | null;
      while ((match = ID_PATTERN.exec((node as Text).data)) !== null) {
        const [, [start, end]] = match.indices!;
        if (start !== 0) {
          (node as Text).splitText(start);
        }

        if (end < (node as Text).length) {
          (node as Text).splitText(end);
        }
      }
    }

    TEMPLATES.set(strings, [template, map]);
  }

  return TEMPLATES.get(strings)!;
}

export function render(
  result: TemplateResult,
  container: ParentNode,
  options?: RenderOptions,
): void {
  const [template, values] = getTemplate(result);

  const fragment = template.content.cloneNode(true) as DocumentFragment;
  const observers: Array<Observer | undefined> = [];

  for (const node of walkTree(
    fragment,
    // eslint-disable-next-line no-bitwise
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
  )) {
    // eslint-disable-next-line default-case
    switch (node.nodeType) {
      case Node.TEXT_NODE: {
        const id = (node as Text).data;
        if (id in values) {
          observers.push(bindText(node as Text, values[id] as any));
        }
        break;
      }
      case Node.ELEMENT_NODE:
        for (const attribute of [...(node as Element).attributes]) {
          const value =
            attribute.name in values
              ? values[attribute.name]
              : attribute.value in values
                ? values[attribute.value]
                : attribute.value;

          if (value) {
            observers.push(bindAttribute(attribute, value as any));
          }
        }
        break;
    }
  }

  (options?.renderer ?? defaultRenderer)(fragment, container);
  observe(
    container,
    observers.filter((fn) => fn != null),
  );
}
