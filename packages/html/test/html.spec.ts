import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { html, render, type TemplateResult } from '../src/index.js';
import type { RenderOptions } from '../src/render.js';
import { cleanup } from './utils.js';

describe('HTML', () => {
  let container: HTMLElement;

  function renderToContainer(result: TemplateResult, opts?: RenderOptions) {
    render(result, container, opts);
    cleanup(container);
    return container.innerHTML;
  }

  beforeEach(() => {
    container = document.createElement('section');
    document.body.append(container);
  });

  afterEach(() => {
    container.remove();
  });

  it('only text', () => {
    expect(renderToContainer(html`${'A'}`)).toMatchInlineSnapshot(`"A"`);
  });

  it('attribute-like text', () => {
    expect(renderToContainer(html`a=${'A'}`)).toMatchInlineSnapshot(`"a=A"`);
  });

  it('< in text', () => {
    expect(renderToContainer(html`a < ${'b'}`)).toMatchInlineSnapshot(
      `"a &lt; b"`,
    );
  });

  it('after tag-like in text', () => {
    expect(renderToContainer(html`a <1a> ${'b'}`)).toMatchInlineSnapshot(
      `"a &lt;1a&gt; b"`,
    );
    expect(renderToContainer(html`a <-a> ${'b'}`)).toMatchInlineSnapshot(
      `"a &lt;-a&gt; b"`,
    );
    expect(renderToContainer(html`a <:a> ${'b'}`)).toMatchInlineSnapshot(
      `"a &lt;:a&gt; b"`,
    );
  });

  it('text child', () => {
    expect(renderToContainer(html`<div>${'A'}</div>`)).toMatchInlineSnapshot(
      `"<div>A</div>"`,
    );
  });

  it('text child of various tag names', () => {
    expect(
      renderToContainer(html`<x-foo>${'A'}</x-foo>`),
    ).toMatchInlineSnapshot(`"<x-foo>A</x-foo>"`);
    expect(
      renderToContainer(html`<x=foo>${'A'}</x=foo>`),
    ).toMatchInlineSnapshot(`"<x=foo>A</x=foo>"`);
    expect(
      renderToContainer(html`<x:foo>${'A'}</x:foo>`),
    ).toMatchInlineSnapshot(`"<x:foo>A</x:foo>"`);
    expect(renderToContainer(html`<x1>${'A'}</x1>`)).toMatchInlineSnapshot(
      `"<x1>A</x1>"`,
    );
  });

  it('text after self-closing tag', () => {
    expect(renderToContainer(html`<input />${'A'}`)).toMatchInlineSnapshot(
      `"<input>A"`,
    );
    expect(
      renderToContainer(html`<!-- @ts-ignore --><x-foo />${'A'}`),
    ).toMatchInlineSnapshot(`"<!-- @ts-ignore --><x-foo>A</x-foo>"`);
  });

  it('text child of element with unbound quoted attribute', () => {
    expect(
      renderToContainer(html`<div a="b">${'d'}</div>`),
    ).toMatchInlineSnapshot(`"<div a="b">d</div>"`);
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script a="b" type="foo">${'d'}</script>`,
      ),
    ).toMatchInlineSnapshot(`"<script a="b" type="foo">d</script>"`);
  });

  it('text child of element with unbound unquoted attribute', () => {
    // prettier-ignore
    expect(renderToContainer(html`<div a=b>${'d'}</div>`)).toMatchInlineSnapshot(`"<div a="b">d</div>"`);
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script a=b type=foo>${'d'}</script>`,
      ),
    ).toMatchInlineSnapshot(`"<script a="b" type="foo">d</script>"`);
  });

  it('renders parts with whitespace after them', () => {
    // prettier-ignore
    expect(renderToContainer(html`<div>${'foo'} </div>`)).toMatchInlineSnapshot(`"<div>foo </div>"`);
  });

  it('renders parts that look like attributes', () => {
    expect(
      renderToContainer(html`<div>foo bar=${'baz'}</div>`),
    ).toMatchInlineSnapshot(`"<div>foo bar=baz</div>"`);
  });

  it('renders multiple parts per element, preserving whitespace', () => {
    expect(
      renderToContainer(html`<div>${'foo'} ${'bar'}</div>`),
    ).toMatchInlineSnapshot(`"<div>foo bar</div>"`);
  });

  it('renders templates with comments', () => {
    expect(
      renderToContainer(
        html`<div>
          <!-- this is a comment -->
          <h1 class="${'foo'}">title</h1>
          <p>${'foo'}</p>
        </div>`,
      ),
    ).toMatchInlineSnapshot(
      `
      "<div>
                <!-- this is a comment -->
                <h1 class="foo">title</h1>
                <p>foo</p>
              </div>"
    `,
    );
  });

  it('text after element', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<div></div>${'A'}`,
      ),
    ).toMatchInlineSnapshot(`"<div></div>A"`);
  });

  it('renders next templates with preceding elements', () => {
    expect(
      renderToContainer(html`<a>${'foo'}</a>${html`<h1>${'bar'}</h1>`}`),
    ).toMatchInlineSnapshot(
      `"<a>foo</a><!--{{opastin-placeholder}}--><h1>bar</h1>"`,
    );
  });

  it('renders expressions with preceding elements', () => {
    // This is nearly the same test case as above, but was causing a
    // different stack trace
    expect(
      renderToContainer(html`<a>${'foo'}</a>${'bar'}`),
    ).toMatchInlineSnapshot(`"<a>foo</a>bar"`);
  });

  it('text in raw text elements', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">${'A'}</script>`,
      ),
    ).toMatchInlineSnapshot(`"<script type="foo">A</script>"`);
    expect(
      renderToContainer(
        // prettier-ignore
        html`<style>${'A'}</style>`,
      ),
    ).toMatchInlineSnapshot(`"<style>A</style>"`);
    expect(
      renderToContainer(html`<title>${'A'}</title>`),
    ).toMatchInlineSnapshot(`"<title>A</title>"`);
    expect(
      renderToContainer(html`<textarea>${'A'}</textarea>`),
    ).toMatchInlineSnapshot(`"<textarea>A</textarea>"`);
  });

  it('text in raw text element after <', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">i < j ${'A'}</script>`,
      ),
    ).toMatchInlineSnapshot(`"<script type="foo">i < j A</script>"`);
  });

  it('text in raw text element after >', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">i > j ${'A'}</script>`,
      ),
    ).toMatchInlineSnapshot(`"<script type="foo">i > j A</script>"`);
  });

  it('text in raw text element inside tag-like string', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">"<div a=${'A'}></div>";</script>`,
      ),
    ).toMatchInlineSnapshot(`"<script type="foo">"<div a=A></div>";</script>"`);
  });

  it('renders inside <script>: only node', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">${'foo'}</script>`,
      ),
    ).toMatchInlineSnapshot(`"<script type="foo">foo</script>"`);
  });

  it('renders inside <script>: first node', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">${'foo'}A</script>`,
      ),
    ).toMatchInlineSnapshot(`"<script type="foo">fooA</script>"`);
  });

  it('renders inside <script>: last node', () => {
    expect(
      // prettier-ignore
      renderToContainer(html`<script type="foo">A${'foo'}</script>`),
    ).toMatchInlineSnapshot(`"<script type="foo">Afoo</script>"`);
  });

  it('renders inside <script>: multiple bindings', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">A${'foo'}B${'bar'}C</script>`,
      ),
    ).toMatchInlineSnapshot(`"<script type="foo">AfooBbarC</script>"`);
  });

  it('renders inside <script>: attribute-like', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">a=${'foo'}</script>`,
      ),
    ).toMatchInlineSnapshot(`"<script type="foo">a=foo</script>"`);
  });

  it('text after script element', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script></script>${'A'}`,
      ),
    ).toMatchInlineSnapshot(`"<script></script>A"`);
  });

  it('text after script element with binding', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">${'A'}</script>${'B'}`,
      ),
    ).toMatchInlineSnapshot(`"<script type="foo">A</script>B"`);
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">1${'A'}</script>${'B'}`,
      ),
    ).toMatchInlineSnapshot(`"<script type="foo">1A</script>B"`);
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">${'A'}1</script>${'B'}`,
      ),
    ).toMatchInlineSnapshot(`"<script type="foo">A1</script>B"`);
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">${'A'}${'B'}</script>${'C'}`,
      ),
    ).toMatchInlineSnapshot(`"<script type="foo">AB</script>C"`);
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">${'A'}</script><p>${'B'}</p>`,
      ),
    ).toMatchInlineSnapshot(`"<script type="foo">A</script><p>B</p>"`);
  });

  it('text after style element', () => {
    expect(
      // prettier-ignore
      renderToContainer(html`<style></style>${'A'}`),
    ).toMatchInlineSnapshot(`"<style></style>A"`);
  });

  it('text inside raw text element, after different raw tag', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo"><style></style>"<div a=${'A'}></div>"</script>`,
      ),
    ).toMatchInlineSnapshot(
      `"<script type="foo"><style></style>"<div a=A></div>"</script>"`,
    );
  });

  it('text inside raw text element, after different raw end tag', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo"></style>"<div a=${'A'}></div>"</script>`,
      ),
    ).toMatchInlineSnapshot(
      `"<script type="foo"></style>"<div a=A></div>"</script>"`,
    );
  });

  it('renders inside raw-like element', () => {
    expect(
      renderToContainer(html`<scriptx>${'foo'}</scriptx>`),
    ).toMatchInlineSnapshot(`"<scriptx>foo</scriptx>"`);
  });

  it('attribute after raw text element', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script></script><div a=${'A'}></div>`,
      ),
    ).toMatchInlineSnapshot(`"<script></script><div a="A"></div>"`);
  });

  it('unquoted attribute', () => {
    expect(renderToContainer(html`<div a=${'A'}></div>`)).toMatchInlineSnapshot(
      `"<div a="A"></div>"`,
    );
    expect(
      renderToContainer(html`<div abc=${'A'}></div>`),
    ).toMatchInlineSnapshot(`"<div abc="A"></div>"`);
    expect(
      renderToContainer(html`<div abc=${'A'}></div>`),
    ).toMatchInlineSnapshot(`"<div abc="A"></div>"`);
    expect(
      renderToContainer(html`<input value=${'A'} />`),
    ).toMatchInlineSnapshot(`"<input value="A">"`);
    expect(
      renderToContainer(html`<input value="${'A'}${'B'}" />`),
    ).toMatchInlineSnapshot(`"<input value="AB">"`);
  });

  it('quoted attribute', () => {
    expect(
      renderToContainer(html`<div a="${'A'}"></div>`),
    ).toMatchInlineSnapshot(`"<div a="A"></div>"`);
    expect(
      renderToContainer(html`<div abc="${'A'}"></div>`),
    ).toMatchInlineSnapshot(`"<div abc="A"></div>"`);
    expect(
      renderToContainer(html`<div abc="${'A'}"></div>`),
    ).toMatchInlineSnapshot(`"<div abc="A"></div>"`);
    expect(
      renderToContainer(html`<div abc="${'A'}/>"></div>`),
    ).toMatchInlineSnapshot(`"<div abc="A/>"></div>"`);
    expect(
      renderToContainer(html`<input value="${'A'}" />`),
    ).toMatchInlineSnapshot(`"<input value="A">"`);
  });

  it('second quoted attribute', () => {
    expect(
      renderToContainer(html`<div a="b" c="${'A'}"></div>`),
    ).toMatchInlineSnapshot(`"<div a="b" c="A"></div>"`);
  });

  it('two quoted attributes', () => {
    expect(
      renderToContainer(html`<div a="${'A'}" b="${'A'}"></div>`),
    ).toMatchInlineSnapshot(`"<div a="A" b="A"></div>"`);
  });

  it('two unquoted attributes', () => {
    expect(
      renderToContainer(html`<div a=${'A'} b=${'A'}></div>`),
    ).toMatchInlineSnapshot(`"<div a="A" b="A"></div>"`);
  });

  it('quoted attribute multi', () => {
    expect(
      renderToContainer(html`<div a="${'A'} ${'A'}"></div>`),
    ).toMatchInlineSnapshot(`"<div a="A A"></div>"`);
  });

  it('quoted attribute with markup', () => {
    expect(
      renderToContainer(html`<div a="<table>${'A'}"></div>`),
    ).toMatchInlineSnapshot(`"<div a="<table>A"></div>"`);
  });

  it('text after quoted bound attribute', () => {
    expect(
      renderToContainer(html`<div a="${'A'}">${'A'}</div>`),
    ).toMatchInlineSnapshot(`"<div a="A">A</div>"`);
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo" a="${'A'}">${'A'}</script>`,
      ),
    ).toMatchInlineSnapshot(`"<script type="foo" a="A">A</script>"`);
  });

  it('text after unquoted bound attribute', () => {
    expect(
      renderToContainer(html`<div a=${'A'}>${'A'}</div>`),
    ).toMatchInlineSnapshot(`"<div a="A">A</div>"`);
    // prettier-ignore
    expect(
      renderToContainer(html`<script type="foo" a=${'A'}>${'A'}</script>`)
    ).toMatchInlineSnapshot(`"<script type="foo" a="A">A</script>"`);
  });

  it('inside start tag', () => {
    expect(renderToContainer(html`<div ${`a`}></div>`)).toMatchInlineSnapshot(
      `"<div a=""></div>"`,
    );
  });

  it('inside start tag x2', () => {
    // We don't support multiple attribute-position bindings yet, so just
    // ensure this parses ok
    expect(
      renderToContainer(html`<div ${`a`} ${`a`}></div>`),
    ).toMatchInlineSnapshot(`"<div a=""></div>"`);
  });

  it('inside start tag after quoted attribute', () => {
    expect(
      renderToContainer(html`<div a="b" ${`c`}></div>`),
    ).toMatchInlineSnapshot(`"<div a="b" c=""></div>"`);
    expect(
      renderToContainer(html`<script a="b" ${`c`}></script>`),
    ).toMatchInlineSnapshot(`"<script a="b" c=""></script>"`);
  });

  it('inside start tag after unquoted attribute', () => {
    // prettier-ignore
    expect(renderToContainer(html`<div a=b ${`c`}></div>`)).toMatchInlineSnapshot(`"<div a="b" c=""></div>"`)
  });

  it('inside start tag before unquoted attribute', () => {
    // bound attributes always appear after static attributes
    expect(
      renderToContainer(html`<div ${`c`} a="b"></div>`),
    ).toMatchInlineSnapshot(`"<div c="" a="b"></div>"`);
  });

  it('inside start tag before quoted attribute', () => {
    // bound attributes always appear after static attributes
    expect(
      renderToContainer(html`<div ${`c`} a="b"></div>`),
    ).toMatchInlineSnapshot(`"<div c="" a="b"></div>"`);
  });

  it('"dynamic" tag name', () => {
    expect(renderToContainer(html`<${'A'}></${'A'}>`)).toMatchInlineSnapshot(
      `"<a></a>"`,
    );
  });

  it('malformed "dynamic" tag name', () => {
    // `</ ` starts a comment
    expect(renderToContainer(html`<${'A'}></ ${'A'}>`)).toMatchInlineSnapshot(
      `"<a><!-- A--></a>"`,
    );
  });

  it('binding after end tag name', () => {
    expect(renderToContainer(html`<div></div ${'A'}>`)).toMatchInlineSnapshot(
      `"<div></div>"`,
    );
    expect(
      renderToContainer(html`<div></div ${'A'}>${'B'}`),
    ).toMatchInlineSnapshot(`"<div></div>B"`);
  });

  it('comment', () => {
    expect(renderToContainer(html`<!--${'A'}-->`)).toMatchInlineSnapshot(
      `"<!--A-->"`,
    );
  });

  it('comment with attribute-like content', () => {
    expect(renderToContainer(html`<!--${'A'}-->`)).toMatchInlineSnapshot(
      `"<!--A-->"`,
    );
  });

  it('comment with element-like content', () => {
    expect(
      renderToContainer(html`<!-- <div>${'A'}</div> -->`),
    ).toMatchInlineSnapshot(`"<!-- <div>A</div> -->"`);
  });

  it('text after comment', () => {
    expect(renderToContainer(html`<!-- -->${'A'}`)).toMatchInlineSnapshot(
      `"<!-- -->A"`,
    );
  });

  it('replaces existing content', () => {
    container.append(document.createElement('div'));
    expect(renderToContainer(html`<span></span>`)).toMatchInlineSnapshot(
      `"<span></span>"`,
    );
  });

  it('renders after existing context with renderer set', () => {
    container.append(document.createElement('div'));
    expect(
      renderToContainer(html`<span></span>`, {
        renderer(fragment, container) {
          container.append(fragment);
        },
      }),
    ).toMatchInlineSnapshot(`"<div></div><span></span>"`);
  });
});
