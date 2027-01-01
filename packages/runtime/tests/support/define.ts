import type {
  Block,
  BrowserComponent,
  ServerComponent,
  Template,
} from '../../src/generated.ts';
import type {
  Cleanup,
  Component,
  LiveRefs,
  ModelSignals,
  ModelValues,
  PropSignals,
  Use,
} from '../../src/index.ts';
import {
  join,
  joinValues,
  type HoleKind,
  type Literal,
  type PropertyHole,
} from './connect.ts';

/** A component as the compiler writes it for each of its two targets. */
export type Compiled<P> = Readonly<{
  server: Component<P>;
  browser: Component<P>;
}>;

// oxlint-disable-next-line typescript/no-invalid-void-type -- without refs, `connect` returns nothing
type NoRefs = void;

/** A component in the form that the compiler writes. */
export function compile<P = {}, M extends object = {}, R = {}>(
  server: Readonly<{
    init?: (props: P, use: Use) => M;
    view: (props: P, model: ModelValues<M>, use: Use) => Template;
  }>,
  browser: Readonly<{
    init?: (props: P, use: Use) => M;
    view: (
      block: Block,
      props: PropSignals<P>,
      model: ModelSignals<M>,
      refs: Record<string, unknown>,
    ) => Template;
    runtime?: (
      props: PropSignals<P>,
      model: ModelSignals<M>,
      refs: LiveRefs<R>,
    ) => Cleanup;
  }>,
): Compiled<P> {
  return {
    server: server as unknown as Component<P>,
    browser: browser as unknown as Component<P>,
  };
}

/** What a test writes by hand in place of the compiler, side by side. */
export type Definition<P, M extends object, R> = Readonly<{
  template: Literal;
  init?: (props: P, use: Use) => M;
  /** The values of the template's holes on the server. */
  view: (props: P, model: ModelValues<M>, use: Use) => readonly unknown[];
  connect: (
    block: Block,
    props: PropSignals<P>,
    model: ModelSignals<M>,
  ) => LiveRefs<R> | NoRefs;
  runtime?: (
    props: PropSignals<P>,
    model: ModelSignals<M>,
    refs: LiveRefs<R>,
  ) => Cleanup;
}>;

export function define<P = {}, M extends object = {}, R = {}>({
  template,
  init,
  view,
  connect,
  runtime,
}: Definition<P, M, R>): Compiled<P> {
  return compile<P, M, R>(
    {
      ...(init && { init }),
      view: (props, model, use) =>
        joinValues(template, view(props, model, use)),
    },
    {
      ...(init && { init }),
      view: (block, props, model, refs) =>
        join(template, block, () => connect(block, props, model), refs),
      ...(runtime && { runtime }),
    },
  );
}

/** The component as another one's generated code uses it. */
export function toServer<P>({ server }: Compiled<P>): ServerComponent {
  return server as unknown as ServerComponent;
}

export function toBrowser<P>({ browser }: Compiled<P>): BrowserComponent {
  return browser as unknown as BrowserComponent;
}

/** The server's component with another starting model. */
export function withModel<P>(
  component: Compiled<P>,
  model: object,
): Component<P> {
  return {
    ...toServer(component),
    init: () => model,
  } as unknown as Component<P>;
}

/** A template from its static HTML, with a hole at each interpolation. */
export function html(
  chunks: TemplateStringsArray,
  ...holes: readonly HoleKind[]
): Literal {
  return { chunks, holes };
}

export const CONTENT: HoleKind = { kind: 'content' };
export const PLACE: HoleKind = { kind: 'place' };
export const REF: HoleKind = { kind: 'ref' };

/** A view that is one place: text, a condition, a list or another component. */
export const ONLY_PLACE: Literal = html`${PLACE}`;

export const VALUE: PropertyHole = {
  kind: 'property',
  name: 'value',
  server: { attribute: 'value' },
  editable: true,
};

export const CHECKED: PropertyHole = {
  kind: 'property',
  name: 'checked',
  server: { attribute: 'checked' },
  editable: true,
};

export const SELECTED: PropertyHole = {
  kind: 'property',
  name: 'selected',
  server: { attribute: 'selected' },
  editable: true,
};

export function attributeHole(name: string): HoleKind {
  return { kind: 'attribute', name };
}
