import { Part } from './Part.ts';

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
