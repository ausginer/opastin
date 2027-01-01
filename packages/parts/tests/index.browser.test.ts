import { describe, expect, it } from 'vitest';
import * as parts from '../src/index.ts';

describe('@opastinjs/parts', () => {
  it('should load and export nothing', () => {
    expect(Object.keys(parts)).toEqual([]);
  });
});
