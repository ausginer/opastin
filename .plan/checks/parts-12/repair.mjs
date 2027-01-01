// Takes parts of the repair out of `hydrate`, to read what they cost.
const replace = (code, pattern, next) => {
  if (!pattern.test(code)) throw new Error(`no ${pattern}`);
  return code.replace(pattern, next);
};
const change = (patterns) => (code, id) =>
  id.endsWith('parts/src/hydrate.ts') ? patterns.reduce((text, [pattern, next]) => replace(text, pattern, next), code) : code;

const ROW_RULE = [
        [/this\.#isInRow \? this\.#group\(row\) : this\.#outermostRow\(row\)/u, 'this.#group(row)'],
        [/  \/\*\*\n   \* Takes a row\.[\s\S]*?\n  \}\n\n(?=  \/\*\* Takes an element and)/u, ''],
];
/** The user's text stays in a row that differs, and can be another row's. */
export const withoutRowRule = change(ROW_RULE);
/** A difference throws, as it did before. */
export const withoutRepair = change([
  ...ROW_RULE,
        [/\n  #correct\([\s\S]*?\n  \}\n/u, '\n  #correct(element, reason) {\n    throw reason;\n  }\n'],
        [/\n  #remake\([\s\S]*?\n  \}\n/u, '\n'],
        [/      if \(\n        !\(error instanceof Mismatch\)[\s\S]*?return this\.#remake\(template, start, error\);/u, '      throw error;'],
        [/      for \(const \{ difference \} of[\s\S]*?\n      \}\n/u, ''],
        [/      for \(const \{ prepare \} of[\s\S]*?\n      \}\n/u, ''],
        [/      for \(const \{ undo \} of[\s\S]*?\n      \}\n/u, ''],
]);
