import { afterEach, describe, expect, it } from 'vitest';
import { createContext, provide } from '../src/index.ts';
import { signal, type Signal } from '../src/signals.ts';
import { content, instance, renderComponent } from './support/connect.ts';
import {
  CONTENT,
  define,
  html,
  toBrowser,
  toServer,
} from './support/define.ts';
import { readHtml, WAYS } from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

type Position = { position: Signal<number> };

const PlayerContext = createContext<Position>({ position: signal(7) });
const NameContext = createContext<string | undefined>('fallback');

/** A component inside another one, and the values that `use` and `runtime` give it. */
const createPage = () => {
  const used: unknown[] = [];
  const started: unknown[] = [];
  const subtitle = define<{}, Position>({
    template: html`<p>${CONTENT}</p>`,
    init(_, use) {
      used.push(use(PlayerContext), use(NameContext));
      return { position: use(PlayerContext).position };
    },
    view: (_, { position }) => [position],
    connect(block, _, { position }) {
      content(block, () => position.value);
    },
    runtime(_, { position }) {
      started.push(position);
    },
  });
  const page = define({
    template: html`<main>${CONTENT}</main>`,
    view: (_, __, use) => [renderComponent(toServer(subtitle), {}, use)],
    connect(block) {
      content(block, instance(toBrowser(subtitle), {}));
    },
  });
  return { page, used, started };
};

describe.each(WAYS)('a context, %s', (way, render) => {
  it('should give the provided value itself, and a field its signal', () => {
    const player = { position: signal(1) };
    const { page, used, started } = createPage();
    const { host } = render(
      page,
      {},
      {
        contexts: [
          provide(PlayerContext, player),
          provide(NameContext, undefined),
        ],
      },
    );
    expect(readHtml(host)).toBe('<main><p>1</p></main>');
    player.position.value = 2;
    expect(readHtml(host)).toBe('<main><p>2</p></main>');
    expect(started[0] === player.position).toBe(true);
    // The server runs `init` first when the page is hydrated.
    expect(used).toHaveLength(way === 'fresh' ? 2 : 4);
    expect(
      used.every((value, index) => value === [player, undefined][index % 2]),
    ).toBe(true);
  });

  it('should give its fallback when nothing is provided', () => {
    const { page, used } = createPage();
    const { host } = render(page, {});
    expect(readHtml(host)).toBe('<main><p>7</p></main>');
    expect(used[1]).toBe('fallback');
  });
});
