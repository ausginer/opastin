import { signal } from '@preact/signals-core';
import { userEvent } from '@vitest/browser/context';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { val } from '../src/directives/val.js';
import {
  html,
  render,
  type TemplateResult,
  type RenderOptions,
} from '../src/index.js';
import { cleanup } from './utils.js';

describe('attributes', () => {
  let container: HTMLElement;

  function renderToContainer(result: TemplateResult, opts?: RenderOptions) {
    render(result, container, opts);
    cleanup(container);
    return container;
  }

  beforeEach(() => {
    container = document.createElement('section');
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
  });

  it('sets regular attributes', () => {
    const s = signal('baz');
    expect(
      renderToContainer(
        html`<div id=${'foo'} class="bar" data-number=${s}></div>`,
      ),
    ).toMatchInlineSnapshot(
      `<section><div id="foo" class="bar" data-number="baz"></div></section>`,
    );
  });

  it('updates regular attributes on signal change', () => {
    const cls = signal('foo');
    const result = renderToContainer(html`<div class=${cls}></div>`);

    expect(result).toMatchInlineSnapshot(
      `<section><div class="foo"></div></section>`,
    );

    cls.value = 'bar';

    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div class="bar"></div>"`,
    );
  });

  it('sets value attributes', () => {
    const s = signal('baz');
    expect(
      renderToContainer(html`<div .a="1" .b=${2} .c=${s} .d=${val(5)}></div>`),
    ).toMatchInlineSnapshot(`<section><div .a="1" .b="2"></div></section>`);
    const [div] = container.children;
    expect(div).to.have.property('c', 'baz');
    expect(div).to.have.property('d', 5);
  });

  it('updates value attributes on signal change', () => {
    const s = signal('baz');
    renderToContainer(html`<div .a=${s}></div>`);
    const [div] = container.children;
    expect(div).to.have.property('a', 'baz');

    s.value = 'foo';

    expect(div).to.have.property('a', 'foo');
  });

  it('sets boolean attributes', () => {
    const s = signal(true);
    expect(
      renderToContainer(
        html`<div
          ?a="false"
          ?b="true"
          ?c=${false}
          ?d=${val(true)}
          ?e=${s}
        ></div>`,
      ),
    ).toMatchInlineSnapshot(
      `<section><div ?a="false" ?b="true" ?c="false" d="" e=""></div></section>`,
    );
  });

  it('updates boolean attributes on signal change', () => {
    const s = signal(true);
    expect(renderToContainer(html`<div ?a=${s}></div>`)).toMatchInlineSnapshot(
      `<section><div a=""></div></section>`,
    );

    s.value = false;

    expect(container.innerHTML).toMatchInlineSnapshot(`"<div></div>"`);
  });

  it('sets event attributes', async () => {
    const s = signal(vi.fn());
    expect(
      renderToContainer(html`<input @input=${s} />`),
    ).toMatchInlineSnapshot(`<section><input></section>`);
    await userEvent.type(container.querySelector('input')!, 'foo');

    expect(s.value).toHaveBeenCalledTimes(3);
  });

  it('updates event attributes on signal change', async () => {
    const s = signal(vi.fn());
    renderToContainer(html`<input @input=${s} />`);
    await userEvent.type(container.querySelector('input')!, 'foo');

    s.value = vi.fn();

    await userEvent.type(container.querySelector('input')!, 'bar');

    expect(s.value).toHaveBeenCalledTimes(3);
  });
});
