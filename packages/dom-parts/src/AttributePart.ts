import type { AbstractConstructor } from 'type-fest';
import { Part } from './Part.ts';
import { PartFragment, PartGroup } from './PartGroup.ts';

function withBase<T extends AbstractConstructor<object>>(
  ctr: T,
  get: (instance: object) => Attr,
) {
  abstract class Base extends ctr {
    get name(): string {
      return get(this).name;
    }

    get localName(): string {
      return get(this).localName;
    }

    get prefix(): string | null {
      return get(this).prefix;
    }

    get namespaceURI(): string | null {
      return get(this).namespaceURI;
    }
  }

  return Base;
}

let attributePartOriginalGetter: (instance: AttributePart) => Attr;

const AbstractAttributePart: AbstractConstructor<
  Part<string | null | undefined>
> =
  // @ts-expect-error: Suppressing the protected constructor error.
  withBase(Part, (instance) => attributePartOriginalGetter(instance));

export class AttributePart extends AbstractAttributePart {
  static {
    attributePartOriginalGetter = (instance: AttributePart): Attr =>
      instance.#original;
  }

  readonly #original: Attr;
  readonly #host: Element;

  constructor(attribute: Attr) {
    if (!attribute.ownerElement) {
      throw new Error('Attribute should be attached to an element.');
    }

    super(attribute.value);
    this.#original = attribute;
    this.#host = attribute.ownerElement;
  }

  override commit(): void {
    if (this.value == null) {
      this.#original.ownerElement?.removeAttributeNode(this.#original);
    } else {
      if (this.#original.ownerElement !== this.#host) {
        this.#host.setAttributeNode(this.#original);
      }

      this.#original.value = this.value;
    }
    super.commit();
  }
}

let attributePartGroupOriginalGetter: (instance: AttributePartGroup) => Attr;

const AbstractAttributePartGroup: AbstractConstructor<PartGroup<string>> =
  // @ts-expect-error: Suppressing the protected constructor error.
  withBase(PartGroup, (instance) => attributePartGroupOriginalGetter(instance));

export class AttributePartGroup extends AbstractAttributePartGroup {
  static {
    attributePartGroupOriginalGetter = (instance: AttributePartGroup): Attr =>
      instance.#original;
  }

  readonly #original: Attr;
  readonly #parts: ReadonlyArray<string | PartFragment<string>>;

  constructor(
    attribute: Attr,
    parts: ReadonlyArray<string | PartFragment<string>>,
  ) {
    super(parts.filter((part) => part instanceof PartFragment));
    this.#parts = parts;
    this.#original = attribute;
  }

  override commit(): void {
    this.#original.value = this.#parts
      .map((part) => (part instanceof PartFragment ? part.value : part))
      .join('');

    super.commit();
  }
}
