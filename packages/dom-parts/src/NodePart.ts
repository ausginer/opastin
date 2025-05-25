import { Part } from './Part.js';

export class NodePart extends Part {
  readonly #node: Node;

  constructor(node: Node) {
    super(undefined);
    this.#node = node;
  }

  get node(): Node {
    return this.#node;
  }
}
