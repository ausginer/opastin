import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AttributePartGroup } from '../src/AttributePart.js';
import { ChildNodePart } from '../src/ChildNodePart.js';

describe('Parts', () => {
  let container: HTMLElement;

  beforeEach(() => {
    container = document.createElement('section');
    document.body.append(container);
  });

  afterEach(() => {
    container.remove();
  });
});
