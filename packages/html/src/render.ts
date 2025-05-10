import { Signal } from '@preact/signals-core';
import { isDirective } from './directive.js';
import Disconnector from './disconnector.js';
import {
  isTemplateResult,
  isTemplateResultArray,
  type TemplateResult,
} from './html.js';
import {
  createAttributePart,
  createBooleanAttributePart,
  createChildPart,
  createElementPart,
  createEventPart,
  createPropertyPart,
  type Part,
  PartType,
} from './parts.js';
import { nothing, type Values, walkTree } from './utils.js';

type TemplateData = readonly [element: HTMLTemplateElement, values: Values];

const TEMPLATES = new WeakMap<TemplateStringsArray, TemplateData>();
const ID_PATTERN = /(\{\{opastin-[0-9]+\}\})/giu;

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
        isTemplateResultArray(value) ||
        isTemplateResult(value) ||
        typeof value === 'function' ||
        value instanceof Node ||
        value === nothing
      ) {
        const id = `{{opastin-${crypto.getRandomValues(new Uint8Array(5)).join('')}}}`;
        str += string + id;
        map[id] = value;
      } else {
        // eslint-disable-next-line @typescript-eslint/no-base-to-string,@typescript-eslint/restrict-plus-operands
        str += string + (value ?? '');
      }
    }

    template.innerHTML = str;

    const nodes = Array.from(
      walkTree(template.content, NodeFilter.SHOW_TEXT, (node) =>
        ID_PATTERN.test((node as Text).data)
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT,
      ),
    );

    for (const node of nodes) {
      const fragment = document.createDocumentFragment();
      fragment.append(
        ...(node as Text).data
          .split(ID_PATTERN)
          .map((section, i) =>
            i % 2 !== 0
              ? document.createComment(section)
              : document.createTextNode(section),
          ),
      );

      node.parentNode!.replaceChild(fragment, node);
    }

    TEMPLATES.set(strings, [template, map]);
  }

  return TEMPLATES.get(strings)!;
}

function setValue(part: Part, value: unknown, disconnector: Disconnector) {
  if (value instanceof Signal) {
    disconnector.subscribe(
      part,
      value.subscribe((newValue) => {
        setValue(part, newValue, disconnector);
      }),
    );
  } else if (isDirective(value)) {
    const unsubscribe = value.call(part);
    if (unsubscribe) {
      disconnector.subscribe(part, unsubscribe);
    }
  } else if (part.type === PartType.CHILD) {
    if (isTemplateResultArray(value)) {
      part.set(
        value
          .map((item) => renderRaw(item, disconnector))
          .reduce((acc, fragment) => {
            acc.append(fragment);
            return acc;
          }, document.createDocumentFragment()),
      );
    } else if (isTemplateResult(value)) {
      part.set(renderRaw(value, disconnector));
    } else {
      part.set(value);
    }
  } else {
    part.set(value);
  }
}

function processNode(
  node: Attr | Comment,
  values: Values,
  disconnector: Disconnector,
) {
  let value: unknown;
  let part: Part | undefined;

  if (node instanceof Comment) {
    if (node.data in values) {
      part = createChildPart(node);
      value = values[node.data];
    }
  } else if (node.name in values) {
    part = createElementPart(node);
    value = values[node.name];
  } else if (node.value in values) {
    value = values[node.value];

    switch (node.name.charAt(0)) {
      case '.':
        part = createPropertyPart(node);
        break;
      case '?':
        part = createBooleanAttributePart(node);
        break;
      case '@':
        part = createEventPart(node);
        break;
      default:
        part = createAttributePart(node);
        break;
    }
  }

  if (!part) {
    return;
  }

  setValue(part, value, disconnector);
}

export function renderRaw(
  result: TemplateResult,
  disconnector: Disconnector,
): DocumentFragment {
  const [template, values] = getTemplate(result);

  const fragment = template.content.cloneNode(true) as DocumentFragment;

  for (const node of walkTree(
    fragment,
    // eslint-disable-next-line no-bitwise
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_COMMENT,
  )) {
    // eslint-disable-next-line default-case
    switch (node.nodeType) {
      case Node.COMMENT_NODE:
        processNode(node as Comment, values, disconnector);
        break;
      case Node.ELEMENT_NODE:
        for (const attribute of [...(node as Element).attributes]) {
          processNode(attribute, values, disconnector);
        }
        break;
    }
  }

  return fragment;
}

export function render(
  result: TemplateResult,
  container: ParentNode,
  options?: RenderOptions,
): void {
  const disconnector: Disconnector = new Disconnector();
  const fragment = renderRaw(result, disconnector);

  (options?.renderer ?? defaultRenderer)(fragment, container);

  disconnector.observe(container);
}
