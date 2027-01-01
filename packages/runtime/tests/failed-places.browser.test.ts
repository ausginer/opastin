import { afterEach, describe, expect, it } from 'vitest';
import { effect } from '../src/index.ts';
import { batch, signal, type ReadonlySignal } from '../src/signals.ts';
import {
  content,
  fragment,
  instance,
  list,
  renderComponent,
  type Block,
} from './support/connect.ts';
import {
  CONTENT,
  define,
  html,
  PLACE,
  toBrowser,
  toServer,
  type Compiled,
} from './support/define.ts';
import {
  describeNodes,
  describeServer,
  readHtml,
  watchErrors,
  WAYS,
} from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

const P = html`<p>${CONTENT}</p>`;
const MAIN = html`<main>${PLACE}</main>`;

type Titles = Readonly<Record<string, { title: string } | undefined>>;

const viewTitle = (title: string) => ({ template: P, values: [title] });

/** `<p>{titles[id].title}</p>`, which fails without the title. */
const titled = (titles: ReadonlySignal<Titles>, id: () => string) =>
  fragment(P, (inner) => {
    content(inner, () => titles.value[id()]!.title);
  });

const KINDS = ['row', 'branch', 'component'] as const;

/** A page that shows something new for `id`, which needs a title. */
const createPage = (kind: (typeof KINDS)[number], isLinked = false) => {
  const id = signal<string | null>(null);
  const titles = signal<Titles>({});
  const child = define<{ id: string }>({
    template: P,
    view: (props) => [titles.value[props.id]!.title],
    connect(block, props) {
      content(block, () => titles.value[props.id.value]!.title);
    },
  });
  const connects: Readonly<Record<typeof kind, (block: Block) => void>> = {
    row(block) {
      list(
        block,
        () => (id.value === null ? [] : [id.value]),
        (key) => key,
        (key) => titled(titles, () => key.value),
      );
    },
    branch(block) {
      const branch = titled(titles, () => id.value!);
      content(block, () => id.value !== null && branch);
    },
    component(block) {
      const component = instance(toBrowser(child), { id: () => id.value });
      content(block, () => id.value !== null && component);
    },
  };
  const page: Compiled<{}> = define({
    template: MAIN,
    view: () => [id.value !== null && viewTitle(titles.value[id.value]!.title)],
    connect: connects[kind],
    runtime() {
      if (isLinked) {
        effect(() => {
          titles.value =
            id.value === null ? {} : { [id.value]: { title: id.value } };
        });
      }
    },
  });
  return { page, id, titles };
};

describe.each(WAYS)('a place that failed, %s', (_, render) => {
  describe.each(KINDS)('with a new %s', (kind) => {
    it.each([false, true])(
      'should show it when its data comes in the same batch, and is written first is %s',
      (isDataFirst) => {
        const errors = watchErrors();
        const { page, id, titles } = createPage(kind);
        const { host } = render(page, {});
        const writes = [
          () => {
            id.value = 'a';
          },
          () => {
            titles.value = { a: { title: 'A' } };
          },
        ];
        batch(() => {
          for (const write of isDataFirst ? writes.toReversed() : writes) {
            write();
          }
        });
        expect(readHtml(host)).toBe('<main><p>A</p></main>');
        expect(errors).toEqual([]);
      },
    );

    it('should show it when an effect gives its data in the same update', () => {
      const errors = watchErrors();
      const { page, id } = createPage(kind, true);
      const { host } = render(page, {});
      id.value = 'a';
      expect(readHtml(host)).toBe('<main><p>a</p></main>');
      expect(errors).toEqual([]);
    });

    it('should show it when its data comes in a later update', () => {
      const errors = watchErrors();
      const { page, id, titles } = createPage(kind);
      const { host } = render(page, {});
      id.value = 'a';
      expect(readHtml(host)).toBe('<main></main>');
      expect(errors).toHaveLength(1);
      titles.value = { a: { title: 'A' } };
      expect(readHtml(host)).toBe('<main><p>A</p></main>');
      expect(errors).toHaveLength(1);
    });
  });

  it.each([false, true])(
    'should show a new row whose data is in a linked field, when the data is written first is %s',
    (isDataFirst) => {
      const errors = watchErrors();
      const items = signal<readonly string[]>(['a']);
      const titles = signal<Titles>({ a: { title: 'A' } });
      const child = define<
        { items: readonly string[]; titles: Titles },
        { titles: Titles }
      >({
        template: html`<div>${CONTENT}</div>`,
        init: (props) => ({ titles: props.titles }),
        view: (props, model) => [
          props.items.map((item) => viewTitle(model.titles[item]!.title)),
        ],
        connect(block, props, model) {
          list(
            block,
            () => props.items.value,
            (item) => item,
            (item) => titled(model.titles, () => item.value),
          );
        },
        runtime(props, model) {
          effect(() => {
            model.titles.value = props.titles.value;
          });
        },
      });
      const page = define({
        template: MAIN,
        view: (_props, _model, use) => [
          renderComponent(
            toServer(child),
            { items: items.value, titles: titles.value },
            use,
          ),
        ],
        connect(block) {
          content(
            block,
            instance(toBrowser(child), {
              items: () => items.value,
              titles: () => titles.value,
            }),
          );
        },
      });
      const { host } = render(page, {});
      const writes = [
        () => {
          items.value = ['b', 'a'];
        },
        () => {
          titles.value = { a: { title: 'A' }, b: { title: 'B' } };
        },
      ];
      batch(() => {
        for (const write of isDataFirst ? writes.toReversed() : writes) {
          write();
        }
      });
      expect(readHtml(host)).toBe('<main><div><p>B</p><p>A</p></div></main>');
      expect(errors).toEqual([]);
    },
  );

  describe('with a new component', () => {
    /** A component with a condition inside, and every signal that decides what it shows. */
    const createDecided = () => {
      const isOpen = signal(false);
      const id = signal('a');
      const isTitled = signal(true);
      const prefix = signal<string | null>('');
      const titles = signal<Titles>({ b: { title: 'B' } });
      const child = define<{ id: string }, { copied: string }>({
        template: html`<div>${PLACE}</div>`,
        init: (props) => ({ copied: prefix.value!.concat(props.id) }),
        view: (_props, { copied }) => [
          isTitled.value && viewTitle(titles.value[copied]!.title),
        ],
        connect(block, _props, { copied }) {
          const inner = titled(titles, () => copied.value);
          content(block, () => isTitled.value && inner);
        },
      });
      const page = define({
        template: MAIN,
        view: (_props, _model, use) => [
          isOpen.value &&
            renderComponent(toServer(child), { id: id.value }, use),
        ],
        connect(block) {
          const shown = instance(toBrowser(child), { id: () => id.value });
          content(block, () => isOpen.value && shown);
        },
      });
      return { page, isOpen, id, isTitled, prefix, titles };
    };

    type Decided = ReturnType<typeof createDecided>;

    it.each<
      readonly [
        name: string,
        prepare: (page: Decided) => void,
        change: (page: Decided) => void,
      ]
    >([
      [
        'its data',
        () => {},
        ({ titles }) => {
          titles.value = { a: { title: 'A' } };
        },
      ],
      [
        'a prop that init copied',
        () => {},
        ({ id }) => {
          id.value = 'b';
        },
      ],
      [
        'the condition around the failed code',
        () => {},
        ({ isTitled }) => {
          isTitled.value = false;
        },
      ],
      [
        'a signal that init read',
        ({ id, prefix }) => {
          id.value = 'b';
          prefix.value = null;
        },
        ({ prefix }) => {
          prefix.value = '';
        },
      ],
    ])(
      'should show it when a later update changes %s',
      (_name, prepare, change) => {
        const errors = watchErrors();
        const decided = createDecided();
        const { page, isOpen } = decided;
        const { host } = render(page, {});
        prepare(decided);
        isOpen.value = true;
        expect(readHtml(host)).toBe('<main></main>');
        expect(errors).toHaveLength(1);
        change(decided);
        expect(host.querySelector('div')).not.toBeNull();
        expect(describeNodes(host)).toEqual(describeServer(page.server, {}));
        expect(errors).toHaveLength(1);
      },
    );
  });

  it('should be reported for each try that fails', () => {
    const errors = watchErrors();
    const { page, id, titles } = createPage('component');
    render(page, {});
    id.value = 'a';
    titles.value = { b: { title: 'B' } };
    expect(errors).toHaveLength(2);
  });

  it('should not be tried again after its end', () => {
    const errors = watchErrors();
    const { page, id, titles } = createPage('component');
    const { end } = render(page, {});
    id.value = 'a';
    end();
    titles.value = { b: { title: 'B' } };
    expect(errors).toHaveLength(1);
  });
});
