// Checks each template and each HTML string of the tests against the form of repo:RD-18 property 5, and each string against what the parser makes of it.
// It goes to packages/runtime/tests/support. The function html calls checkTemplate, and createHost and renderToString call checkString. A hole in a tag is written as «name».
const VOID = new Set(['area','base','br','col','embed','hr','img','input','link','meta','source','track','wbr']);
const REFS: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#13;': '\r' };
type Tree = [name: string, children: unknown[]];
const counts = { templates: 0, strings: 0, compared: 0 };
const fail = (why: string, text: string): void => { console.log('READ FORM ' + why + ': ' + JSON.stringify(text)); };
const text = (raw: string, whole: string): string => {
  const rest = raw.replaceAll(/&(?:amp|lt|gt|quot|#13);/gu, '');
  if (/[&<>"\r\0]/u.test(rest)) fail('a text or value with a raw character', whole);
  return raw.replaceAll(/&(?:amp|lt|gt|quot|#13);/gu, (ref) => REFS[ref]!);
};
const parse = (source: string): unknown[] => {
  const root: Tree = ['', []]; const stack: Tree[] = [root]; let at = 0;
  while (at < source.length) {
    if (source[at] !== '<') {
      const next = source.indexOf('<', at); const end = next < 0 ? source.length : next;
      stack.at(-1)![1].push(text(source.slice(at, end), source)); at = end; continue;
    }
    if (source.startsWith('<!--', at)) { const end = source.indexOf('-->', at); if (source.slice(at + 4, end).includes('<')) fail('a comment with <', source); at = end + 3; continue; }
    const close = /^<\/([a-z][a-z0-9-]*)>/u.exec(source.slice(at));
    if (close) { const open = stack.pop()!; if (open[0] !== close[1]) { fail('an end tag that does not fit, ' + close[1], source); return root[1]; } at += close[0].length; continue; }
    const open = /^<([a-z][a-z0-9-]*)((?:«[^»]*»|\s+[a-z][a-z0-9:-]*(?:="[^"]*")?)*)(\/?)>/u.exec(source.slice(at));
    if (!open) { fail('a start tag outside the form', source.slice(at)); return root[1]; }
    const names = [...open[2]!.matchAll(/«([^»]*)»|\s+([a-z][a-z0-9:-]*)(?:="([^"]*)")?/gu)].map(([, hole, name, value]) => { if (value) text(value, source); return hole === undefined ? name! : hole; }).filter(Boolean);
    if (new Set(names).size !== names.length) fail('an attribute twice', source);
    if (open[3]) fail('a self-closing tag', source);
    const element: Tree = [open[1]!, []]; stack.at(-1)![1].push(element);
    if (!VOID.has(open[1]!)) stack.push(element);
    if (['noscript', 'template', 'script', 'style'].includes(open[1]!)) fail('an element to look at, ' + open[1]!, source);
    at += open[0].length;
  }
  if (stack.length > 1) fail('an element without its end tag', source);
  return root[1];
};
const read = (parent: ParentNode): unknown[] => [...parent.childNodes].filter((node) => node.nodeType !== 8).map((node) => (node.nodeType === 3 ? (node as Text).data : [(node as Element).localName, read(node as Element)]));
export const checkTemplate = (chunks: readonly string[], holes: readonly any[]): void => {
  counts.templates += 1;
  for (const hole of holes) { const name = hole.kind === 'attribute' ? hole.name : hole.server?.attribute; if (name && name !== name.toLowerCase()) fail('a name of a hole with another case', name); }
  let joined = chunks[0]!;
  holes.forEach((hole, index) => { const name = hole.kind === 'attribute' ? hole.name : (hole.server?.attribute ?? ''); joined += /<[^>]*$/u.test(joined) ? '«' + name + '»' : ''; joined += chunks[index + 1]!; });
  parse(joined);
};
export const checkString = (source: string): void => {
  counts.strings += 1; const tree = parse(source);
  if (typeof document === 'undefined') return;
  counts.compared += 1; const div = document.createElement('div'); div.innerHTML = source;
  const expected = JSON.stringify(tree); const actual = JSON.stringify(read(div));
  if (expected !== actual) fail('the parser makes ' + actual + ' of', source);
};
export const report = (): void => { console.log('READ COUNTS ' + JSON.stringify(counts)); };
