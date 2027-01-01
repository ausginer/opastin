import type { OmitIndexSignature, WritableKeysOf } from 'type-fest';

/** An element, a `Map` of elements by key inside a list, or an element or `null`. */
type Ref<E> = E | ReadonlyMap<unknown, E> | null;

/** What a parent can write on everything in a view. */
type ParentAttributes<E> = Readonly<{
  /** Names the instance. With a new key, the old one ends and a new one is made. */
  key?: string | number;
  ref?: Ref<E>;
}>;

/** The attributes of ARIA. Each takes text, such as `'false'`, and not a boolean. */
type AriaName =
  | 'activedescendant'
  | 'atomic'
  | 'autocomplete'
  | 'braillelabel'
  | 'brailleroledescription'
  | 'busy'
  | 'checked'
  | 'colcount'
  | 'colindex'
  | 'colindextext'
  | 'colspan'
  | 'controls'
  | 'current'
  | 'describedby'
  | 'description'
  | 'details'
  | 'disabled'
  | 'dropeffect'
  | 'errormessage'
  | 'expanded'
  | 'flowto'
  | 'grabbed'
  | 'haspopup'
  | 'hidden'
  | 'invalid'
  | 'keyshortcuts'
  | 'label'
  | 'labelledby'
  | 'level'
  | 'live'
  | 'modal'
  | 'multiline'
  | 'multiselectable'
  | 'orientation'
  | 'owns'
  | 'placeholder'
  | 'posinset'
  | 'pressed'
  | 'readonly'
  | 'relevant'
  | 'required'
  | 'roledescription'
  | 'rowcount'
  | 'rowindex'
  | 'rowindextext'
  | 'rowspan'
  | 'selected'
  | 'setsize'
  | 'sort'
  | 'valuemax'
  | 'valuemin'
  | 'valuenow'
  | 'valuetext';

type AriaAttributes = Readonly<{
  [K in AriaName as `aria-${K}`]?: string;
}>;

/** The attributes of every HTML element. */
type GlobalAttributes = AriaAttributes &
  Readonly<{
    accesskey?: string;
    autocapitalize?: string;
    autocorrect?: 'on' | 'off';
    autofocus?: boolean;
    class?: string;
    contenteditable?: 'true' | 'false' | 'plaintext-only';
    customelementregistry?: boolean;
    dir?: 'ltr' | 'rtl' | 'auto';
    draggable?: 'true' | 'false';
    enterkeyhint?: string;
    exportparts?: string;
    headingoffset?: number;
    headingreset?: boolean;
    hidden?: boolean | 'until-found';
    id?: string;
    inert?: boolean;
    inputmode?: string;
    itemid?: string;
    itemprop?: string;
    itemref?: string;
    itemscope?: boolean;
    itemtype?: string;
    lang?: string;
    nonce?: string;
    part?: string;
    popover?: 'auto' | 'manual' | 'hint';
    role?: string;
    slot?: string;
    spellcheck?: 'true' | 'false';
    style?: string;
    tabindex?: number | string;
    title?: string;
    translate?: 'yes' | 'no';
    writingsuggestions?: 'true' | 'false';
  }>;

/** The writable properties that an element has beside the ones of every element. */
type OwnProperties<E> = WritableKeysOf<
  // A `form` also has each of its fields under the field's name.
  Omit<OmitIndexSignature<E>, keyof HTMLElement>
>;

/**
 * Properties of HTML's own elements that are no attribute and no state of a view, or
 * whose attribute has another name or type.
 */
type ScriptProperty =
  | 'acceptCharset'
  | 'defaultChecked'
  | 'defaultMuted'
  | 'defaultSelected'
  | 'defaultValue'
  | 'htmlFor'
  | 'httpEquiv'
  | 'indeterminate'
  | 'returnValue'
  | 'selectedIndex'
  | 'selectionDirection'
  | 'selectionEnd'
  | 'selectionStart'
  | 'shadowRootCustomElementRegistry'
  | 'text'
  | 'valueAsNumber';

/** An element of HTML: its attributes as HTML spells them, with the property's type. */
type NativeAttributes<E> = Readonly<{
  [
    K in Exclude<
      OwnProperties<E>,
      // A `select` has no such attribute. `selected` of an `option` takes its place.
      ScriptProperty | (E extends HTMLSelectElement ? 'value' : never)
    > as E[K] extends string | number | boolean | null
      ? Lowercase<K & string>
      : never
  ]?: E[K];
}>;

/** An element of a library: its own properties, under their names. */
type CustomAttributes<E> = Readonly<{
  [
    K in OwnProperties<E> as E[K] extends (...args: never) => unknown
      ? never
      : K
  ]?: E[K];
}>;

/** What an element takes that its properties don't show. */
type FurtherAttributes = Readonly<{
  audio: Readonly<{ loading?: 'eager' | 'lazy' }>;
  button: Readonly<{
    commandfor?: string;
    form?: string;
    popovertarget?: string;
  }>;
  fieldset: Readonly<{ form?: string }>;
  form: Readonly<{ 'accept-charset'?: string }>;
  iframe: Readonly<{ sandbox?: string }>;
  img: Readonly<{ controls?: boolean }>;
  input: Readonly<{
    alpha?: boolean;
    form?: string;
    list?: string;
    popovertarget?: string;
    switch?: boolean;
  }>;
  label: Readonly<{ for?: string }>;
  link: Readonly<{ blocking?: string; color?: string; sizes?: string }>;
  meta: Readonly<{ charset?: string; 'http-equiv'?: string }>;
  object: Readonly<{ form?: string }>;
  output: Readonly<{ for?: string; form?: string }>;
  script: Readonly<{ blocking?: string }>;
  select: Readonly<{ form?: string }>;
  style: Readonly<{ blocking?: string }>;
  template: Readonly<{
    for?: string;
    shadowrootcustomelementregistry?: boolean;
    shadowrootslotassignment?: 'manual' | 'named';
  }>;
  textarea: Readonly<{ form?: string }>;
  video: Readonly<{ loading?: 'eager' | 'lazy' }>;
}>;

type ElementAttributes<Name extends keyof HTMLElementTagNameMap> =
  GlobalAttributes &
    ParentAttributes<HTMLElementTagNameMap[Name]> &
    (Name extends `${string}-${string}`
      ? CustomAttributes<HTMLElementTagNameMap[Name]>
      : NativeAttributes<HTMLElementTagNameMap[Name]>) &
    (Name extends keyof FurtherAttributes ? FurtherAttributes[Name] : unknown) &
    Readonly<{ children?: unknown }>;

type Elements = {
  [Name in keyof HTMLElementTagNameMap]: ElementAttributes<Name>;
};

/**
 * The types of JSX, for `jsxImportSource`. An element that a library declares in
 * `HTMLElementTagNameMap` is known without another step.
 */
// oxlint-disable-next-line typescript/no-namespace -- TypeScript looks for a namespace of this name
export namespace JSX {
  export type Element = unknown;

  export interface ElementChildrenAttribute {
    children: {};
  }

  /**
   * What a parent writes on a component. Its `ref` is for a component whose view is
   * always the same one element, and is that element. Nothing checks this.
   */
  export interface IntrinsicAttributes extends ParentAttributes<globalThis.Element> {}

  export interface IntrinsicElements extends Elements {}
}
