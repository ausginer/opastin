import { describe, it, beforeEach, afterEach } from 'vitest';
import { html, render } from '../src/index.js';

describe('directives', () => {
  let container: HTMLElement;

  beforeEach(() => {
    container = document.createElement('section');
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
  });

  it('runs a simple directive', () => {
    render(html`<button`, container);
  });
});
