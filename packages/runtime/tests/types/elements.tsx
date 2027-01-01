// Type tests for the attributes of JSX. `just typecheck` is their run.
import './components.tsx';

export const accepted: readonly unknown[] = [
  <input
    type="checkbox"
    checked
    value="a"
    readonly
    maxlength={3}
    class="b"
    form="c"
  />,
  <label for="a" data-name="b">
    a
  </label>,
  <td colspan={2} tabindex={0} hidden="until-found" />,
  <p lang="fi" aria-label="a" aria-hidden="true" key={1} />,
  <types-field value="a" slot="b" />,
  <select>
    <option value="a" selected>
      a
    </option>
  </select>,
  // A name with a hyphen that the types don't list is accepted.
  <p accept-nothing="a">a</p>,
];

export const refused: readonly unknown[] = [
  // @ts-expect-error a library's element checks its properties
  <types-field value={1} />,
  // @ts-expect-error a method isn't an attribute
  <types-field click={() => {}} />,
  // @ts-expect-error a boolean would be left out, and not written as "false"
  <p aria-pressed={false} />,
  // @ts-expect-error the same for a name that has no list of values
  <p aria-current={false} />,
  // @ts-expect-error HTML spells it `class`
  <p className="a" />,
  // @ts-expect-error an element has only its own attributes
  <p checked />,
  // @ts-expect-error a hole can't have a name of another namespace
  <p xml:lang="fi">a</p>,
  // @ts-expect-error a hole can't have a name of another namespace
  <p xlink:href="#a">a</p>,
  // @ts-expect-error a hole can't name a namespace
  <p xmlns="http://www.w3.org/1999/xhtml">a</p>,
  // @ts-expect-error HTML has no such attribute, and `selected` of an option takes its place
  <select value="a" />,
  // @ts-expect-error HTML spells it `accept-charset`
  <form acceptcharset="utf-8" />,
  // @ts-expect-error a form has only its own attributes
  <form checked />,
  // @ts-expect-error no element of SVG is among the types
  <use href="#a" />,
  // @ts-expect-error no such element
  <unknown-element />,
];
