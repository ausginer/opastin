// The experiment with one change at a time, to read what each answer of repo:RD-27 weighs.
const replace = (pairs) => (code) => pairs.reduce((text, [from, to]) => { if (!text.includes(from)) throw new Error('no ' + from); return text.replace(from, () => to); }, code);
const files = (map) => (code, id) => { for (const [name, pairs] of Object.entries(map)) if (id.endsWith('parts/src/' + name)) return replace(pairs)(code); return code; };
export const VARIANTS = {
  // A difference counts for the nearest template with a key, and not for the ones around it.
  nearest: files({ 'hydrate.ts': [["    if (template.key !== undefined && this.#count > count) {\n      for (const [field, reset] of this.#fields.splice(fieldCount)) {\n        field.kind = 'replaced';\n        this.#writes.push(reset);\n      }\n    }\n", "    if (template.key !== undefined) {\n      if (this.#count > count) {\n        for (const [field, reset] of this.#fields.splice(fieldCount)) {\n          field.kind = 'replaced';\n          this.#writes.push(reset);\n        }\n      }\n      this.#count = count;\n    }\n"]] }),
  // create, insert and hydrate hold back what starts inside them, and run at once inside a write.
  held: files({
    'ordered-writer.ts': [["export function runInOrder(run: () => void): void {\n  if (isWriting) {\n    waiting.push(run);\n    return;\n  }\n\n  isWriting = true;\n\n  try {\n    run();\n  }", "export function runInOrder(run: () => void): void {\n  if (isWriting) {\n    waiting.push(run);\n  } else {\n    hold(run);\n  }\n}\n\nexport function hold<T>(run: () => T): T {\n  if (isWriting) {\n    return run();\n  }\n\n  isWriting = true;\n\n  try {\n    return run();\n  }"]],
    'group.ts': [["import { applyTo, OrderedWriter, runInOrder }", "import { applyTo, hold, OrderedWriter, runInOrder }"], ["    parent.insertBefore(this.collect(), before);", "    hold(() => parent.insertBefore(this.collect(), before));"], ["  return createGroup(template) as unknown as Group<H>;", "  return hold(() => createGroup(template)) as unknown as Group<H>;"]],
    'hydrate.ts': [["import { Place } from './place.ts';", "import { Place } from './place.ts';\nimport { hold } from './ordered-writer.ts';"], ["  const walk = new Walk(host);\n\n  try {\n    const group = walk.start(template, host);\n    walk.finish(onDifference);\n    return group as unknown as Group<H>;\n  } catch (error) {\n    walk.end();\n    throw error;\n  }", "  return hold(() => {\n    const walk = new Walk(host);\n\n    try {\n      const group = walk.start(template, host);\n      walk.finish(onDifference);\n      return group as unknown as Group<H>;\n    } catch (error) {\n      walk.end();\n      throw error;\n    }\n  });"]] }),
  // The same template object is never written again, in a group, a place and a row.
  same: files({
    'group.ts': [["  override apply(template: Template): void {\n", "  override apply(template: Template): void {\n    if (template === this.template) {\n      return;\n    }\n\n"]],
    'list-part.ts': [["          // A caller can keep the template of a row that hasn't changed.\n          if (row.group.template !== template) {\n            row.group.apply(template);\n          }\n", "          row.group.apply(template);\n"]] }),
  // A field differs when the server would write another text for what it has.
  text: files({ 'hydrate.ts': [["if ((element as Element & Record<string, unknown>)[name] !== value) {", "if (toAttribute((element as Element & Record<string, AttributeValue>)[name]) !== toAttribute(value)) {"]] }),
  // Without the hole for which the server writes nothing.
  'no part()': files({
    'hydrate.ts': [["    if (hole.kind === 'part') {\n      const part = new hole.Part(element);\n      this.#writes.push(() => {\n        part.write(hole.value);\n      });\n      return part;\n    }\n\n", ""]],
    'blueprint.ts': [["    hole.kind === 'part' ||\n", ""]] }),
  // The server sees that an element has ended by itself, and knows the other elements without an end tag.
  ends: files({ 'render-to-string.ts': [["source|track|wbr)\\b)[^<]*>$/iu", "source|track|wbr|param)\\b)[^<]*(?<!\\/)>$/iu"]] }),
};
/** Every one, except that part() stays for the random models, which use it. */
export const all = (code, id) => Object.entries(VARIANTS).reduce((text, [name, change]) => (name === 'no part()' ? text : change(text, id)), code);
/** What repo:RD-27 asks for, with the owner's open question answered as proposed. */
export const decided = (code, id) => VARIANTS['no part()'](all(code, id), id);
