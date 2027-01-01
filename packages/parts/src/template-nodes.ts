import type { NodeRange, Place } from './place.ts';

/**
 * The nodes of one template, fresh or from the server. It gives the holes one
 * after another, so the caller asks for them in the order of the template.
 */
export interface TemplateNodes extends NodeRange {
  /**
   * The root element. For several roots, it is the fragment that holds them until
   * they are inserted, and `null` when they came from the server.
   */
  readonly root: Element | DocumentFragment | null;
  /** The element of the next hole: an attribute, a property or a reference. */
  element(): Element;
  /** The place of the next hole: an element's content, or among other nodes. */
  place(): Place;
}

/** The nodes of a template that a place or a list holds, with their owner. */
export interface Group {
  readonly nodes: TemplateNodes;
  /**
   * Runs once, after the nodes have left the document, or when a new row never
   * reaches it because another row threw. The owner disposes of the parts inside
   * that hold groups of their own.
   */
  dispose(): void;
}
