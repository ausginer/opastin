import { beforeEach, describe, expect, it } from 'vitest';
import { ChildNodePart } from '../src/ChildNodePart.js';

describe('ChildNodePart', () => {
  let container: HTMLElement;
  let defaultMarker: Text;

  beforeEach(() => {
    container = document.createElement('section');
    document.body.append(container);
    defaultMarker = document.createTextNode('');
    container.append(defaultMarker);
  });

  it('creates an empty ChildNodePart for an element', () => {
    const part = new ChildNodePart(defaultMarker);
    expect(container).toMatchInlineSnapshot(`<section></section>`);

    const span = document.createElement('span');
    span.textContent = 'Foo';
    part.value = span;
    part.commit();

    expect(container).toMatchInlineSnapshot(
      `<section><span>Foo</span></section>`,
    );
  });

  it('appends multiple nodes', () => {
    const part = new ChildNodePart(defaultMarker);
    const firstNode = document.createElement('span');
    firstNode.textContent = 'Foo';
    const secondNode = document.createElement('span');
    secondNode.textContent = 'Bar';

    part.value = [firstNode, secondNode];
    part.commit();
    expect(container).toMatchInlineSnapshot(
      `<section><span>Foo</span><span>Bar</span></section>`,
    );
  });

  it('removes controlled nodes on null value', () => {
    const part = new ChildNodePart(defaultMarker);
    const firstNode = document.createElement('span');
    const secondNode = document.createElement('span');
    part.value = [firstNode, secondNode];
    part.commit();
    expect(container).toMatchInlineSnapshot(
      `<section><span></span><span></span></section>`,
    );

    part.value = null;
    part.commit();
    expect(container).toMatchInlineSnapshot(`<section></section>`);
  });

  it('allows setting a single node', () => {
    const part = new ChildNodePart(defaultMarker);
    const node = document.createElement('span');
    node.textContent = 'Foo';
    part.value = node;
    part.commit();
    expect(container).toMatchInlineSnapshot(
      `<section><span>Foo</span></section>`,
    );
  });

  it('allows setting a single text node', () => {
    const part = new ChildNodePart(defaultMarker);
    part.value = document.createTextNode('Foo');
    part.commit();

    expect(container).toMatchInlineSnapshot(`<section>Foo</section>`);
  });

  it('allows creating multiple ChildNodeParts for a single element', () => {
    const delimiter = document.createTextNode('Lorem ipsum dolor sit amet');
    container.append(delimiter);
    const secondMarker = document.createTextNode('');
    container.append(secondMarker);
    const part = new ChildNodePart(defaultMarker);
    const secondPart = new ChildNodePart(secondMarker);

    const firstNode = document.createElement('span');
    firstNode.textContent = 'Foo';
    const secondNode = document.createElement('span');
    secondNode.textContent = 'Bar';
    part.value = firstNode;
    secondPart.value = secondNode;

    part.commit();
    secondPart.commit();

    expect(container).toMatchInlineSnapshot(
      `<section><span>Foo</span>Lorem ipsum dolor sit amet<span>Bar</span></section>`,
    );

    part.value = null;
    part.commit();

    expect(container).toMatchInlineSnapshot(
      `<section>Lorem ipsum dolor sit amet<span>Bar</span></section>`,
    );

    secondPart.value = null;
    secondPart.commit();

    expect(container).toMatchInlineSnapshot(
      `<section>Lorem ipsum dolor sit amet</section>`,
    );
  });

  it('stringifies the value that is not a node, array, null or undefined', () => {
    const part = new ChildNodePart(defaultMarker);
    part.value = 123;
    part.commit();
    expect(container).toMatchInlineSnapshot(`<section>123</section>`);

    part.value = [true, false, 123, 'foo', { foo: 'bar' }];
    part.commit();
    expect(container).toMatchInlineSnapshot(
      `<section>truefalse123foo[object Object]</section>`,
    );
  });

  it('flattens all nested arrays assigned to the value', () => {
    const part = new ChildNodePart(defaultMarker);

    part.value = [
      document.createElement('span'),
      [1, 2, 3],
      [document.createTextNode('Lorem ipsum')],
      document.createElement('div'),
      [[[[[document.createElement('article')]]]]],
    ];
    part.commit();
    expect(container).toMatchInlineSnapshot(
      `<section><span></span>123Lorem ipsum<div></div><article></article></section>`,
    );
  });

  it('points to the previous sibling node that is not a part', () => {
    const previousNode = document.createTextNode('Lorem ipsum dolor sit amet');
    container.prepend(previousNode);
    const part = new ChildNodePart(defaultMarker);

    expect(part.previousSibling).toBe(previousNode);
  });

  it('points to the next sibling node that is not a part', () => {
    const nextNode = document.createTextNode('Lorem ipsum dolor sit amet');
    container.append(nextNode);
    const part = new ChildNodePart(defaultMarker);
    expect(part.nextSibling).toBe(nextNode);
  });

  it('points to the previous sibling that is a part', () => {
    const previousMarker = document.createTextNode('');
    container.prepend(previousMarker);
    const part = new ChildNodePart(defaultMarker);
    const previousPart = new ChildNodePart(previousMarker);

    expect(part.previousSibling).toBe(previousPart);
  });

  it('points to the next sibling that is a part', () => {
    const nextMarker = document.createTextNode('');
    container.append(nextMarker);
    const part = new ChildNodePart(defaultMarker);
    const nextPart = new ChildNodePart(nextMarker);
    expect(part.nextSibling).toBe(nextPart);
  });

  it('has null for previousSibling if there is no previous sibling', () => {
    const part = new ChildNodePart(defaultMarker);
    expect(part.previousSibling).toBe(null);
  });

  it('has null for nextSibling if there is no next sibling', () => {
    const part = new ChildNodePart(defaultMarker);
    expect(part.nextSibling).toBe(null);
  });

  it('gets the element it belongs to', () => {
    const part = new ChildNodePart(defaultMarker);
    expect(part.element).toBe(container);
  });

  it('throws an error if the element children are modified directly', () => {
    const part = new ChildNodePart(defaultMarker);
    const span = document.createElement('span');
    part.value = span;
    part.commit();

    container.removeChild(span);

    expect(() => part.commit()).toThrowError(
      'Element children were modified outside of the part.',
    );
  });

  it('throws an error if the initial node does not have parent element', () => {
    container.removeChild(defaultMarker);

    expect(() => new ChildNodePart(defaultMarker)).toThrowError(
      'Node must be connected to a parent element',
    );
  });
});
