import { describe, expect, it } from 'vitest';
import { stringifyProps } from '../src/index.ts';

describe('stringifyProps', () => {
  it.each([
    '</script>',
    '<!--',
    '<script',
    '<!-- <script> </script>',
    String.fromCodePoint(0x2028, 0x26, 0x22, 0x5c),
  ])('should give back %j from a page', (text) => {
    const props = { text, list: [{ [text]: null }] };
    const page = new DOMParser().parseFromString(
      `<script type="application/json">${stringifyProps(props)}</script><p>after</p>`,
      'text/html',
    );
    expect(JSON.parse(page.querySelector('script')!.textContent)).toEqual(
      props,
    );
    expect(page.querySelector('p')!.textContent).toBe('after');
  });
});
