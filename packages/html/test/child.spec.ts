import { effect, type Signal, signal } from '@preact/signals-core';
import { userEvent } from '@vitest/browser/context';
import { describe, it, beforeEach, afterEach, vi, expect } from 'vitest';
import {
  type Directive,
  directive,
  type ElementPart,
  html,
  PartType,
  render as _render,
  type TemplateResult,
} from '../src/index.js';
import { nothing } from '../src/utils.js';
import { cleanup } from './utils.js';

describe('child', () => {
  let container: HTMLElement;

  function render(result: TemplateResult, container: HTMLElement) {
    _render(result, container);
    cleanup(container);
  }

  beforeEach(() => {
    container = document.createElement('section');
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
  });

  describe('simple values', () => {
    it('renders a string', () => {
      const value = 'foo';
      render(html`<div>${value}</div>`, container);
      expect(container).toMatchInlineSnapshot(
        `<section><div>foo</div></section>`,
      );
    });

    it('renders a number', () => {
      const value = 42;
      render(html`<div>${value}</div>`, container);
      expect(container).toMatchInlineSnapshot(
        `<section><div>42</div></section>`,
      );
    });

    it('renders a boolean', () => {
      const value = true;
      render(html`<div>${value}</div>`, container);
      expect(container).toMatchInlineSnapshot(
        `<section><div>true</div></section>`,
      );
    });

    it('renders a null', () => {
      const value = null;
      render(html`<div>${value}</div>`, container);
      expect(container).toMatchInlineSnapshot(`<section><div></div></section>`);
    });

    it('renders an undefined', () => {
      const value = undefined;
      render(html`<div>${value}</div>`, container);
      expect(container).toMatchInlineSnapshot(`<section><div></div></section>`);
    });

    it('renders a Node', () => {
      const value = document.createElement('section');
      value.classList.add('foo');
      render(html`<div>${value}</div>`, container);
      expect(container).toMatchInlineSnapshot(
        `<section><div><!--{{opastin-placeholder}}--><section class="foo"></section></div></section>`,
      );
    });

    it('renders nothing', () => {
      render(html`<div>${nothing}</div>`, container);
      expect(container).toMatchInlineSnapshot(
        `<section><div>{{opastin-1012291128227}}</div></section>`,
      );
    });
  });

  describe('null, undefined & nothing', () => {
    let s: Signal<string | undefined | null | typeof nothing>;

    beforeEach(() => {
      s = signal('foo');
      render(html`<div>${s}</div>`, container);
    });

    it('removes content on null', () => {
      expect(container).toMatchInlineSnapshot(
        `<section><div><!--{{opastin-placeholder}}-->foo</div></section>`,
      );
      s.value = null;
      expect(container).toMatchInlineSnapshot(
        `<section><div><!--{{opastin-placeholder}}--></div></section>`,
      );
    });

    it('removes content on undefined', () => {
      expect(container).toMatchInlineSnapshot(
        `<section><div><!--{{opastin-placeholder}}--></div></section>`,
      );
      s.value = undefined;
      expect(container).toMatchInlineSnapshot(
        `<section><div><!--{{opastin-placeholder}}--></div></section>`,
      );
    });

    it('does nothing on "nothing"', () => {
      expect(container).toMatchInlineSnapshot(
        `<section><div><!--{{opastin-placeholder}}--></div></section>`,
      );
      s.value = nothing;
      expect(container).toMatchInlineSnapshot(
        `<section><div><!--{{opastin-placeholder}}--></div></section>`,
      );
    });
  });
});
