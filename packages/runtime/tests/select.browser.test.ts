import { afterEach, describe, expect, it } from 'vitest';
import { renderToString } from '../src/index.ts';
import { batch, signal } from '../src/signals.ts';
import {
  attribute,
  content,
  elementRef,
  fragment,
  list,
  property,
} from './support/connect.ts';
import {
  attributeHole,
  CONTENT,
  define,
  html,
  REF,
  SELECTED,
} from './support/define.ts';
import { createHost, readHtml, WAYS, type Render } from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

const OPTION = html`<option${attributeHole('value')}${SELECTED}>${CONTENT}</option>`;

/**
 * ```tsx
 * <select ref={refs.select}>
 *   {names.map((name) => <option key={name} value={name} selected={name === chosen}>{name}</option>)}
 * </select>
 * ```
 */
const renderSelect = (
  render: Render,
  start: readonly string[],
  first: string,
) => {
  const names = signal(start);
  const chosen = signal(first);
  const page = define<{}, {}, { select: HTMLSelectElement }>({
    template: html`<select${REF}>${CONTENT}</select>`,
    view: () => [
      undefined,
      names.value.map((name) => ({
        template: OPTION,
        values: [name, name === chosen.value, name],
      })),
    ],
    connect(block) {
      const select = elementRef(block) as HTMLSelectElement;
      list(
        block,
        () => names.value,
        (name) => name,
        (name) =>
          fragment(OPTION, (row) => {
            attribute(row, 'value', () => name.value);
            property(row, SELECTED, () => name.value === chosen.value);
            content(row, () => name.value);
          }),
      );
      return { select };
    },
    runtime(_props, _model, { select }) {
      select.addEventListener('change', () => {
        chosen.value = select.value;
      });
    },
  });
  const { host } = render(page, {});
  const select = host.querySelector('select')!;
  /** What the page shows, what the model has, and what the server's HTML shows. */
  const read = () => {
    const server = createHost(renderToString(page.server, {}));
    const shown = server.querySelector('select')!.value;
    server.remove();
    return [select.value, chosen.value, shown];
  };
  return { names, chosen, host, select, read };
};

// A linear congruential generator, so that each run has the same states.
const createRandom = () => {
  let seed = 42;

  return (limit: number): number => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return Math.floor((seed / 2_147_483_648) * limit);
  };
};

describe.each(WAYS)('selected on each option, %s', (_, render) => {
  it('should keep the page, the model and the server equal in random states', () => {
    const random = createRandom();
    const pickNames = () => {
      const picked = ['a', 'b', 'c', 'd', 'e']
        .filter(() => random(2) > 0)
        .map((name) => [random(100), name] as const)
        .toSorted(([a], [b]) => a - b)
        .map(([, name]) => name);
      return picked.length > 0 ? picked : ['c'];
    };
    const pick = (names: readonly string[]) => names[random(names.length)]!;

    for (let run = 0; run < 30; run += 1) {
      const start = pickNames();
      const { names, chosen, select, read } = renderSelect(
        render,
        start,
        pick(start),
      );
      expect(new Set(read()).size).toBe(1);

      for (let step = 0; step < 8; step += 1) {
        if (random(3) === 0) {
          select.value = pick(names.value);
          select.dispatchEvent(new Event('change', { bubbles: true }));
          expect(chosen.value).toBe(select.value);
        } else {
          const next = pickNames();
          const choice = pick(next);
          const writes = [
            () => {
              names.value = next;
            },
            () => {
              chosen.value = choice;
            },
          ];
          batch(() => {
            for (const write of random(2) > 0 ? writes : writes.toReversed()) {
              write();
            }
          });
          expect(chosen.value).toBe(choice);
        }

        expect(new Set(read()).size).toBe(1);
      }
    }
  });

  it("should show the model's option when the options come later", () => {
    const { names, host, read } = renderSelect(render, [], 'b');
    expect(readHtml(host)).toBe('<select></select>');
    names.value = ['a', 'b', 'c'];
    window.dispatchEvent(new PageTransitionEvent('pageshow'));
    expect(read()).toEqual(['b', 'b', 'b']);
  });
});
