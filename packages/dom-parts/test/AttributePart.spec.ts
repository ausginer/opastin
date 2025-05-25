import { beforeEach, describe, expect, it } from 'vitest';
import { AttributePartGroup } from '../src/AttributePart.js';

describe('AttributePart', () => {
  let container: HTMLElement;
  let attribute: Attr;

  beforeEach(() => {
    container = document.createElement('section');
    container.setAttribute('class', 'bar');

    document.body.append(container);

    [attribute] = container.attributes;
  });

  it('creates an empty AttributePart for an element', () => {
    const part = new AttributePartGroup(attribute);
    expect(container).toMatchInlineSnapshot(`<section foo="bar"></section>`);
  });
});
