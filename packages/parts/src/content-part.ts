import { createGroup, type TemplateGroup } from './group.ts';
import { OrderedWriter } from './ordered-writer.ts';
import type { Place } from './place.ts';
import { TemplateValue, type Content, type ContentHole } from './template.ts';
import { toText, type TextValue } from './values.ts';

/** Writes nothing, text or a template into a place. */
export class ContentPart extends OrderedWriter<Content> {
  readonly #place: Place;
  #value: Content;
  #group: TemplateGroup | null;

  constructor(
    place: Place,
    _hole: ContentHole,
    value?: Content,
    group: TemplateGroup | null = null,
  ) {
    super();
    this.#place = place;
    this.#value = value;
    this.#group = group;
  }

  [Symbol.dispose](): void {
    this.finish();
  }

  protected override apply(value: Content): void {
    if (value === this.#value) {
      return;
    }

    const group = this.#group;

    if (!(value instanceof TemplateValue)) {
      const text = toText(value);
      const oldText = group ? '' : toText(this.#value as TextValue);
      this.#value = value;
      this.#group = null;

      if (group || text !== oldText) {
        this.#place.show(text, oldText !== '');
      }
    } else if (
      group?.template.chunks === value.chunks &&
      group.template.key === value.key
    ) {
      this.#value = value;
      group.write(value);
      return;
    } else {
      // It comes first, because it may throw. The part then keeps what it holds.
      const next = createGroup(value);

      if (this.isEnded) {
        next.finish();
        return;
      }

      // Getters, and the place reads the group that it holds.
      const { first, last } = this.#place;
      this.#value = value;
      this.#group = next;
      this.#place.replace(first, last, next.inserted, next);
    }

    // Only after the nodes have gone.
    group?.finish();

    if (this.isEnded) {
      this.#place.remove();
    }
  }

  protected override end(): void {
    this.#group?.finish();
  }
}
