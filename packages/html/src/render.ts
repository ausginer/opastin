import { Signal } from '@preact/signals-core';
import { isDirective } from './directive.ts';
import Disconnector from './disconnector.ts';
import {
  isTemplateResult,
  isTemplateResultArray,
  type TemplateResult,
} from './html.ts';
import {
  createAttributePart,
  createBooleanAttributePart,
  createChildPart,
  createElementPart,
  createEventPart,
  createPropertyPart,
  type Part,
  type PartValue,
  type StripExternalValueTypes,
} from './parts.ts';
import { nothing, type Values, walkTree } from './utils.ts';

const ID_PATTERN = /(\{\{opastin-[0-9]+\}\})/iu;

function defaultRenderer(fragment: DocumentFragment, container: ParentNode) {
  container.replaceChildren(fragment);
}

export type RenderOptions = Readonly<{
  host?: object;
  renderer?(fragment: DocumentFragment, container: ParentNode): void;
}>;

function processNode(
  node: Attr | Comment,
  values: Values,
  disconnector: Disconnector,
) {
  let value: unknown;
  let part: Part | undefined;

  if (node instanceof Comment) {
    if (node.data in values) {
      part = createChildPart(
        node,
        (set) =>
          function setter(this, value) {
            if (value === nothing) {
              return;
            }

            if (value instanceof Signal) {
              disconnector.subscribe(
                this,
                value.subscribe((newValue) => setter.call(this, newValue)),
              );
            } else if (isDirective(value)) {
              const unsubscribe = value.call(this);
              if (unsubscribe) {
                disconnector.subscribe(this, unsubscribe);
              }
            } else if (isTemplateResultArray(value)) {
              set(
                value
                  .map((item) => renderRaw(item, disconnector))
                  .reduce((acc, fragment) => {
                    acc.append(fragment);
                    return acc;
                  }, document.createDocumentFragment()),
              );
            } else if (isTemplateResult(value)) {
              set(renderRaw(value, disconnector));
            } else {
              set(value);
            }
          },
      );
      value = values[node.data];
    }
  } else {
    const createSetter = <P extends Part>(
      set: (newValue: StripExternalValueTypes<PartValue<P>>) => void,
    ) =>
      function setter(this: P, value: PartValue<P>) {
        if (value === nothing) {
          return;
        }

        if (value instanceof Signal) {
          disconnector.subscribe(
            this,
            value.subscribe((newValue) => setter.call(this, newValue)),
          );
        } else if (isDirective(value)) {
          const unsubscribe = value.call(this);
          if (unsubscribe) {
            disconnector.subscribe(this, unsubscribe);
          }
        } else {
          set(value as StripExternalValueTypes<PartValue<P>>);
        }
      };

    if (node.name in values) {
      part = createElementPart(node, createSetter);
      value = values[node.name];
    } else if (node.value in values) {
      value = values[node.value];

      switch (node.name.charAt(0)) {
        case '.':
          part = createPropertyPart(node, createSetter);
          break;
        case '?':
          part = createBooleanAttributePart(node, createSetter);
          break;
        case '@':
          part = createEventPart(node, createSetter);
          break;
        default:
          part = createAttributePart(node, createSetter);
          break;
      }
    }
  }

  if (!part) {
    return;
  }

  part.set(value);
}

export function renderRaw(
  { strings, values: _v }: TemplateResult,
  disconnector: Disconnector,
): DocumentFragment {
  const template = document.createElement('template');

  let str = '';
  const values: Record<string, unknown> = {};

  for (let i = 0; i < strings.length; i++) {
    const string = strings[i]!;
    const value = _v[i];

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
      values[id] = value;
    } else {
      // eslint-disable-next-line @typescript-eslint/no-base-to-string, @typescript-eslint/restrict-plus-operands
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

  const { content: fragment } = template;

  for (const node of walkTree(
    fragment,

    // oxlint-disable-next-line no-bitwise
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_COMMENT,
  )) {
    // oxlint-disable-next-line default-case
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
