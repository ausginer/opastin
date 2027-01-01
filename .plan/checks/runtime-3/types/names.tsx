// Do the JSX types of ../../runtime-1/types report the names that an attribute hole can't have?
export const names = [
  <p lang="fi">a</p>,
  // @ts-expect-error
  <p xml:lang="fi">a</p>,
  // @ts-expect-error
  <p xlink:href="#a">a</p>,
  // @ts-expect-error: no element of SVG is among the types, so `use` isn't either
  <use href="#a" />,
  // A name with a hyphen that the types don't list is accepted.
  <p accept-nothing="a">a</p>,
];
