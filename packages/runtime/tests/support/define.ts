import type {
  Hole,
  PropertyHole,
  Template,
  TemplateContent,
} from '@opastinjs/parts';
import type {
  Block,
  BrowserComponent,
  ServerComponent,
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

/** A component as the compiler writes it for each of its two targets. */
export type Compiled<P> = Readonly<{
  server: Component<P>;
  browser: Component<P>;
}>;

// oxlint-disable-next-line typescript/no-invalid-void-type -- without refs, `connect` returns nothing
type NoRefs = void;

/** What a test writes by hand in place of the compiler, side by side. */
export type Definition<P, M extends object, R> = Readonly<{
  template: Template;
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
  const server: ServerComponent = {
    init,
    view: (props, model, use): TemplateContent => ({
      template,
      values: view(props, model, use),
    }),
  };
  const browser: BrowserComponent = { template, init, connect, runtime };
  return {
    server: server as unknown as Component<P>,
    browser: browser as unknown as Component<P>,
  };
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
  ...holes: readonly Hole[]
): Template {
  return { chunks, holes };
}

export const CONTENT: Hole = { kind: 'content' };
export const PLACE: Hole = { kind: 'place' };
export const REF: Hole = { kind: 'ref' };

/** A view that is one place: text, a condition, a list or another component. */
export const ONLY_PLACE: Template = html`${PLACE}`;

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

export function attributeHole(name: string): Hole {
  return { kind: 'attribute', name };
}
