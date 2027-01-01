import type { Part, PartHole } from '@opastinjs/parts';
import type { Target } from './connect.ts';
import type { Block, EditableProperty } from './scope.ts';
import { writeLater, type WaitingWrite } from './updates.ts';

/** Writes a property that the user can change, and reads it. */
export class FieldPart implements Part<unknown> {
  readonly element: Element;
  readonly #name: string;

  constructor(target: Element, { name }: PartHole) {
    this.element = target;
    this.#name = name;
  }

  read(): unknown {
    return (this.element as Element & Record<string, unknown>)[this.#name];
  }

  write(value: unknown): void {
    if (value !== this.read()) {
      (this.element as Element & Record<string, unknown>)[this.#name] = value;
    }
  }
}

/** A property that the user can change. Its later values wait for the end of the update. */
export class EditableTarget
  implements Target<unknown, unknown>, EditableProperty, WaitingWrite
{
  readonly owner: Block;
  #part: FieldPart | undefined;
  /** The model's value. */
  #last: unknown;

  constructor(block: Block) {
    this.owner = block;
  }

  get element(): Element {
    return this.#part!.element;
  }

  isChanged(): boolean {
    return this.#part!.read() !== this.#last;
  }

  start(value: unknown): unknown {
    this.#last = value;
    return value;
  }

  connect(part: Part<unknown>): void {
    this.#part = part as FieldPart;
    this.owner.addEditable(this);
  }

  write(_part: Part<unknown>, value: unknown): void {
    this.#last = value;
    writeLater(this);
  }

  writeLast(): void {
    this.#part!.write(this.#last);
  }
}
