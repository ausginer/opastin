/**
 * Writes values one after another. A write can run code of the page, such as a
 * custom element or a listener for `blur`, and that code can write again or end the
 * writer. A write that starts during another one waits for it, so the last one wins.
 * After the end, no write does anything.
 */
export abstract class OrderedWriter<V> {
  #isEnded = false;
  #isWriting = false;
  /** The value of the last write that started during the present one. */
  #waiting: readonly [value: V] | null = null;

  get isEnded(): boolean {
    return this.#isEnded;
  }

  write(value: V): void {
    if (this.#isEnded) {
      return;
    }

    if (this.#isWriting) {
      this.#waiting = [value];
      return;
    }

    this.#isWriting = true;

    try {
      this.apply(value);
    } finally {
      this.#isWriting = false;
      // The write below sets the field.
      const waiting = this.#waiting;

      if (waiting) {
        this.#waiting = null;
        this.write(waiting[0]);
      }
    }
  }

  /** Ends the writer and what it holds, once. It removes no node. */
  finish(): void {
    if (!this.#isEnded) {
      this.#isEnded = true;
      this.end();
    }
  }

  /**
   * Writes a value. When {@link isEnded} changes while it runs, it stops, and ends what
   * it has made.
   */
  protected abstract apply(value: V): void;

  protected abstract end(): void;
}
