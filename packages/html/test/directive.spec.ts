import { effect, type Signal, signal } from '@preact/signals-core';
import { userEvent } from '@vitest/browser/context';
import { describe, it, beforeEach, afterEach, vi, expect } from 'vitest';
import {
  type Directive,
  directive,
  type ElementPart,
  html,
  PartType,
  render,
  type TemplateResult,
} from '../src/index.js';
import { cleanup } from './utils.js';

describe('directives', () => {
  let container: HTMLElement;

  beforeEach(() => {
    container = document.createElement('section');
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
  });

  describe('part types', () => {
    function runPartTest(
      type: PartType,
      create: (d: Directive) => TemplateResult,
    ) {
      const spy = vi.fn();
      const tst = directive(spy);
      render(create(tst), container);
      expect(spy).toHaveBeenCalledWith({
        type,
        host: container.firstChild,
        set: expect.any(Function),
      });
    }

    it('runs directive with AttributePart', () =>
      runPartTest(
        PartType.ATTRIBUTE,
        (d: Directive) => html`<div attr=${d}></div>`,
      ));

    it('runs directive with PropertyPart', () =>
      runPartTest(
        PartType.PROPERTY,
        (d: Directive) => html`<div .value=${d}></div>`,
      ));
    it('runs directive with BooleanAttributePart', () =>
      runPartTest(
        PartType.BOOLEAN_ATTRIBUTE,
        (d: Directive) => html`<div ?bool=${d}></div>`,
      ));
    it('runs directive with EventPart', () =>
      runPartTest(
        PartType.EVENT,
        (d: Directive) => html`<div @evt=${d}></div>`,
      ));
    it('runs directive with ElementPart', () =>
      runPartTest(PartType.ELEMENT, (d: Directive) => html`<div ${d}></div>`));
    it('runs directive with ChildPart', () =>
      runPartTest(PartType.CHILD, (d: Directive) => html`<div>${d}</div>`));
  });

  describe('part value setting', () => {
    function createDirective(s: Signal<unknown>): Directive {
      return directive((part) => {
        effect(() => {
          part.set(s.value);
        });
      });
    }

    it('sets the AttributePart value', () => {
      const s = signal('foo');
      const tst = createDirective(s);
      render(html`<div class=${tst}></div>`, container);
      expect(container.firstElementChild).toMatchInlineSnapshot(`
        <div
          class="foo"
        />
      `);

      s.value = 'bar';

      expect(container.firstElementChild).toMatchInlineSnapshot(`
        <div
          class="bar"
        />
      `);
    });

    it('sets the PropertyPart value', () => {
      const s = signal('foo');
      const tst = createDirective(s);
      render(html`<div .value=${tst}></div>`, container);
      expect(container.firstChild).to.have.property('value', 'foo');

      s.value = 'bar';

      expect(container.firstChild).to.have.property('value', 'bar');
    });

    it('sets the BooleanAttributePart value', () => {
      const s = signal(true);
      const tst = createDirective(s);
      render(html`<div ?bool=${tst}></div>`, container);
      expect(container.firstChild).toHaveAttribute('bool', '');

      s.value = false;

      expect(container.firstChild).not.toHaveAttribute('bool');
    });

    it('sets the EventPart value', async () => {
      const spy1 = vi.fn();
      const s = signal(spy1);
      const tst = createDirective(s);
      render(html`<button @click=${tst}></button>`, container);
      await userEvent.click(container.firstElementChild!);
      expect(spy1).toHaveBeenCalledTimes(1);

      const spy2 = vi.fn();
      s.value = spy2;

      await userEvent.click(container.firstElementChild!);
      expect(spy1).toHaveBeenCalledTimes(1);
      expect(spy2).toHaveBeenCalledTimes(1);
    });

    it('sets the ElementPart value', () => {
      class ElementDirective {
        readonly #part: ElementPart;

        constructor(part: ElementPart) {
          this.#part = part;
        }

        addClass(...cls: readonly string[]): void {
          const element = this.#part.host as Element;
          element.classList.add(...cls);
        }
      }

      let el: ElementDirective;
      const tst = directive((part: ElementPart) => {
        el = new ElementDirective(part);
      });
      render(html`<div class="foo" ${tst}></div>`, container);
      expect(container.firstChild).toMatchInlineSnapshot(`
        <div
          class="foo"
        />
      `);

      el!.addClass('bar', 'baz');

      expect(container.firstChild).toMatchInlineSnapshot(`
        <div
          class="foo bar baz"
        />
      `);
    });

    it('sets the ChildPart value', () => {
      const node1 = document.createElement('section');
      node1.classList.add('foo');

      const s = signal(node1);
      const tst = createDirective(s);
      render(html`<div>${tst}</div>`, container);
      cleanup(container);
      expect(container.firstChild).toMatchInlineSnapshot(`
        <div>
          
          <!--{{opastin-placeholder}}-->
          <section
            class="foo"
          />
          
        </div>
      `);

      const node2 = document.createElement('article');
      node2.classList.add('bar');

      s.value = node2;

      expect(container.firstChild).toMatchInlineSnapshot(`
        <div>
          
          <!--{{opastin-placeholder}}-->
          <article
            class="bar"
          />
          
        </div>
      `);
    });
  });
});
