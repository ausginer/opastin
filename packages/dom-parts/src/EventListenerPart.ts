import { Part } from './Part.ts';

export class EventListenerPart extends Part {
  readonly #element: Element;
  readonly #eventName: string;
  readonly #eventListener: EventListenerObject;

  constructor(element: Element, eventName: string) {
    const defaultEventListener = () => {};
    super(defaultEventListener);
    this.#element = element;
    this.#eventName = eventName;
    this.#eventListener = {
      handleEvent: defaultEventListener,
    };

    this.#element.addEventListener(eventName, this.#eventListener);
  }

  get element(): Element {
    return this.#element;
  }

  get eventName(): string {
    return this.#eventName;
  }

  override commit(): void {
    const { value } = this;
    if (value == null) {
      this.#element.removeEventListener(this.#eventName, this.#eventListener);
    } else if (typeof value === 'function') {
      this.#eventListener.handleEvent =
        value as EventListenerObject['handleEvent'];
    } else {
      throw new TypeError('Event listener must be a function');
    }

    super.commit();
  }
}
