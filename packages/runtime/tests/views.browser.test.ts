import { afterEach, describe, expect, it } from 'vitest';
import { signal, type Signal } from '../src/signals.ts';
import {
  content,
  fragment,
  instance,
  keyed,
  list,
  renderComponent,
} from './support/connect.ts';
import {
  CONTENT,
  define,
  html,
  ONLY_PLACE,
  PLACE,
  toBrowser,
  toServer,
  type Compiled,
} from './support/define.ts';
import {
  areSame,
  describeNodes,
  describeServer,
  readHtml,
  WAYS,
} from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

const B = html`<b>${CONTENT}</b>`;
const U = html`<u>u</u>`;
const TWO = html`<i>${CONTENT}</i><s>s</s>`;

/** Each has a step from 0 to 2, and changes with it. */
type Stepped = Compiled<{ step: number }>;

const condition: Stepped = define<{ step: number }>({
  template: ONLY_PLACE,
  view: ({ step }) => [
    step === 0
      ? { template: B, values: [step] }
      : step === 1
        ? { template: U, values: [] }
        : null,
  ],
  connect(block, { step }) {
    const first = fragment(B, (inner) => {
      content(inner, () => step.value);
    });
    const second = fragment(U, () => {});
    content(block, () =>
      step.value === 0 ? first : step.value === 1 ? second : null,
    );
  },
});

const keys = (step: number) => [[1, 2], [3, 2, 1], []][step]!;

const rows: Stepped = define<{ step: number }>({
  template: ONLY_PLACE,
  view: ({ step }) => [
    keys(step).map((key) => ({ template: B, values: [key] })),
  ],
  connect(block, { step }) {
    list(
      block,
      () => keys(step.value),
      (key) => key,
      (key) =>
        fragment(B, (row) => {
          content(row, () => key.value);
        }),
    );
  },
});

const twoElements: Stepped = define<{ step: number }>({
  template: TWO,
  view: ({ step }) => [step],
  connect(block, { step }) {
    content(block, () => step.value);
  },
});

const text: Stepped = define<{ step: number }>({
  template: ONLY_PLACE,
  view: ({ step }) => [['a', '', 'c'][step]],
  connect(block, { step }) {
    content(block, () => ['a', '', 'c'][step.value]);
  },
});

const component: Stepped = define<{ step: number }>({
  template: ONLY_PLACE,
  view: ({ step }, _, use) => [
    renderComponent(toServer(condition), { step }, use),
  ],
  connect(block, { step }) {
    content(block, instance(toBrowser(condition), { step: () => step.value }));
  },
});

const VIEWS: ReadonlyArray<readonly [name: string, view: Stepped]> = [
  ['a condition', condition],
  ['a list', rows],
  ['two elements', twoElements],
  ['a text', text],
  ['another component', component],
];
const STEPS = [1, 2, 0, 2, 1, 0];

/** The component with a model whose step a test can change. */
const withStep = (view: Stepped, step: Signal<number>): Compiled<{}> =>
  define({
    template: ONLY_PLACE,
    view: (_, __, use) => [
      renderComponent(toServer(view), { step: step.value }, use),
    ],
    connect(block) {
      content(block, instance(toBrowser(view), { step: () => step.value }));
    },
  });

describe.each(WAYS)('a view of any kind, %s', (_, render) => {
  describe.each(VIEWS)('%s', (__, view) => {
    it('should be the root of a mount', () => {
      const { host, end } = render(view, { step: 0 });
      expect(describeNodes(host)).toEqual(
        describeServer(view.server, { step: 0 }),
      );
      end();
      expect(host.childNodes).toHaveLength(0);
    });

    it('should be updated beside other nodes', () => {
      const step = signal(0);
      const inner = withStep(view, step);
      const page = define({
        template: html`<p>before${PLACE}<br></p>`,
        view: (_props, _model, use) => [
          renderComponent(toServer(inner), {}, use),
        ],
        connect(block) {
          content(block, instance(toBrowser(inner), {}));
        },
      });
      const { host } = render(page, {});

      for (const next of STEPS) {
        step.value = next;
        expect(describeNodes(host)).toEqual(describeServer(page.server, {}));
      }
    });

    it('should be a row that moves, changes and goes', () => {
      const step = signal(0);
      const ids = signal<readonly number[]>([1, 2, 3]);
      const page = define({
        template: html`<div>${CONTENT}</div>`,
        view: (_props, _model, use) => [
          ids.value.map((id) =>
            renderComponent(
              toServer(view),
              { step: (step.value + id) % 3 },
              use,
            ),
          ),
        ],
        connect(block) {
          list(
            block,
            () => ids.value,
            (id) => id,
            (id) =>
              instance(toBrowser(view), {
                step: () => (step.value + id.value) % 3,
              }),
          );
        },
      });
      const { host } = render(page, {});

      for (const [index, next] of [
        [3, 1, 2],
        [3, 2],
        [4, 2, 3, 5],
        [5, 4, 3, 2, 1],
        [],
        [2],
      ].entries()) {
        ids.value = next;
        expect(describeNodes(host)).toEqual(describeServer(page.server, {}));
        step.value = index % 3;
        expect(describeNodes(host)).toEqual(describeServer(page.server, {}));
      }
    });

    it('should be made anew with a new key', () => {
      const key = signal(1);
      const page = define({
        template: html`<div>${PLACE}<hr></div>`,
        view: (_props, _model, use) => [
          renderComponent(toServer(view), { step: 0 }, use),
        ],
        connect(block) {
          keyed(block, () => key.value, instance(toBrowser(view), { step: 0 }));
        },
      });
      const { host } = render(page, {});
      const before = [...host.firstElementChild!.childNodes].slice(0, -1);
      key.value = 2;
      expect(describeNodes(host)).toEqual(describeServer(page.server, {}));
      expect(before.some((node) => node.isConnected)).toBe(false);
    });
  });

  it('should keep the elements of a row with two elements that moves', () => {
    const ids = signal<readonly number[]>([1, 2]);
    const page = define({
      template: html`<div>${CONTENT}</div>`,
      view: (_props, _model, use) => [
        ids.value.map((step) =>
          renderComponent(toServer(twoElements), { step }, use),
        ),
      ],
      connect(block) {
        list(
          block,
          () => ids.value,
          (id) => id,
          (id) => instance(toBrowser(twoElements), { step: () => id.value }),
        );
      },
    });
    const { host } = render(page, {});
    const [a, b, c, d] = host.firstElementChild!.children;
    ids.value = [2, 1];
    expect(areSame([...host.firstElementChild!.children], [c, d, a, b])).toBe(
      true,
    );
  });

  it('should give two slots of a custom element their content', () => {
    const headline = signal('Aamu');
    const slots = define({
      template: html`<b slot="headline">${CONTENT}</b><i slot="support">s</i>`,
      view: () => [headline.value],
      connect(block) {
        content(block, () => headline.value);
      },
    });
    const page = define({
      template: html`<view-card>${PLACE}</view-card>`,
      view: (_props, _model, use) => [
        renderComponent(toServer(slots), {}, use),
      ],
      connect(block) {
        content(block, instance(toBrowser(slots), {}));
      },
    });
    const { host } = render(page, {});
    headline.value = 'Ilta';
    const assigned = Array.from(
      host.querySelector('view-card')!.shadowRoot!.querySelectorAll('slot'),
      (slot) => slot.assignedNodes().map(({ textContent }) => textContent),
    );
    expect(assigned).toEqual([['Ilta'], ['s']]);
    expect(readHtml(host)).toContain('<b slot="headline">Ilta</b>');
  });
});

class ViewCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML =
      '<slot name="headline"></slot><slot name="support"></slot>';
  }
}

customElements.define('view-card', ViewCard);
