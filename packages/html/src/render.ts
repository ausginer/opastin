import { Signal } from '@preact/signals-core';
import { isTemplateResult, type TemplateResult } from './html.js';
import { isPart } from './part.js';
import {
  type CustomElement,
  observe,
  type Observer,
  type Values,
  walkTree,
} from './utils.js';

type TemplateData = readonly [element: HTMLTemplateElement, values: Values];

const TEMPLATES = new WeakMap<TemplateStringsArray, TemplateData>();

function bind<T>(
  value: T,
  owner: ParentNode,
  update: (value: T) => void,
): Observer | undefined {
  if (value instanceof Signal) {
    const unsubscribe = value.subscribe(update);

    return (record: MutationRecord) => {
      if (
        record.removedNodes
          .values()
          .flatMap((node) => walkTree(node, NodeFilter.SHOW_ELEMENT))
          .some((node) => node === owner)
      ) {
        unsubscribe();
      }
    };
  } else {
    update(value);
  }
}

function bindAttribute(node: Attr, values: Values) {
  const owner = node.ownerElement as CustomElement;
  const name = node.name;

  // Value attribute binding:
  //
  // @example
  // ```ts
  // const value = signal('str');
  // html`<input .value=${value}>`;
  // ```
  if (name.startsWith('.')) {
    let value: unknown;

    if (node.value in values) {
      const v = values[node.value];
      value = isPart(v) ? v.value : v;
    } else {
      value = owner.getAttribute(name);
    }

    owner.removeAttribute(name);

    const _name = name.slice(1);

    return bind(value, owner, (value) => {
      owner[_name] = value;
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
    let value: unknown;

    if (node.value in values) {
      const v = values[node.value];
      value = isPart(v) ? v.value : v;
    } else {
      value = owner.getAttribute(name) !== 'false';
    }

    owner.removeAttribute(name);

    const _name = name.slice(1);

    return bind(value, owner, (value) => {
      if (value) {
        owner.setAttribute(_name, '');
      } else {
        owner.removeAttribute(_name);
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
    const value = values[node.value];
    owner.removeAttribute(name);

    const _name = name.slice(1);

    const listenerObject: EventListenerObject = {
      handleEvent(_: Event) {},
    };

    owner.addEventListener(_name, listenerObject);

    return bind(value, owner, (value) => {
      if (typeof value !== 'function') {
        throw new TypeError(`Expected a function, got ${typeof value}`);
      }

      listenerObject.handleEvent = value as EventListenerObject['handleEvent'];
    });
  }

  if (node.value in values) {
    // Default attribute binding:
    //
    // @example
    // ```ts
    // const id = signal('str');
    // html`<div id=${id}></div>`;
    // ```
    const value = values[node.value];
    return bind(value, owner, (value) => {
      node.value = String(value);
    });
  }
}

function bindText(node: Text, values: Values) {
  const id = node.data.trim();
  const value = values[id];

  if (value instanceof Signal) {
    const owner = node.parentNode!;
    let replaceableChildren: Node[] = [];

    const comment = document.createComment(id);
    owner.replaceChild(comment, node);

    return bind(value, owner, (_value) => {
      replaceableChildren.forEach((el) => owner.removeChild(el));

      if (isTemplateResult(_value)) {
        render(_value, owner, {
          renderer(fragment) {
            replaceableChildren = Array.from(fragment.children);
            comment.after(fragment);
          },
        });
      } else if (_value != null) {
        const textNode = document.createTextNode(String(_value));
        replaceableChildren = [textNode];
        comment.after(textNode);
      } else {
        replaceableChildren = [];
      }
    });
  }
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
    let map: Record<string, unknown> = {};

    for (let i = 0; i < strings.length; i++) {
      const string = strings[i];
      const value = values[i];

      if (isTemplateResult(value)) {
        const [_template, _map] = getTemplate(value);
        str += string + _template.innerHTML;
        Object.assign(map, _map);
      } else if (value instanceof Signal || isPart(value)) {
        const id = `opastin-${crypto.randomUUID()}`;
        str += string + id;
        map[id] = value;
      } else {
        str += string + (value != null ? value : '');
      }
    }

    template.innerHTML = str;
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
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
  )) {
    switch (node.nodeType) {
      case Node.TEXT_NODE: {
        observers.push(bindText(node as Text, values));
        break;
      }
      case Node.ELEMENT_NODE:
        {
          for (const attr of [...(node as Element).attributes]) {
            observers.push(bindAttribute(attr, values));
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
