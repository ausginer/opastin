import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AttributePart } from '../src/AttributePart.ts';

describe('AttributePart', () => {
  let container: HTMLElement;

  beforeEach(() => {
    container = document.createElement('section');
    container.setAttribute('class', 'bar');
    document.body.append(container);
  });

  afterEach(() => {
    container.remove();
  });

  it('should write the attribute at the commit and remove it for null', () => {
    const part = new AttributePart(container.getAttributeNode('class')!);

    part.value = 'baz';
    expect(container.getAttribute('class')).toBe('bar');

    part.commit();
    expect(container.getAttribute('class')).toBe('baz');

    part.value = null;
    part.commit();
    expect(container.hasAttribute('class')).toBe(false);
  });
});
