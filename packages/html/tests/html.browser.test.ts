import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { html, render, type TemplateResult } from '../src/index.ts';
import type { RenderOptions } from '../src/render.ts';
import { cleanup } from './utils.ts';

describe('HTML', () => {
  let container: HTMLElement;

  function renderToContainer(result: TemplateResult, opts?: RenderOptions) {
    render(result, container, opts);
    cleanup(container);
    return container;
  }

  beforeEach(() => {
    container = document.createElement('section');
    document.body.append(container);
  });

  afterEach(() => {
    container.remove();
  });

  it('only text', () => {
    expect(renderToContainer(html`${'A'}`)).toMatchInlineSnapshot(
      `<section>A</section>`,
    );
  });

  it('attribute-like text', () => {
    expect(renderToContainer(html`a=${'A'}`)).toMatchInlineSnapshot(
      `<section>a=A</section>`,
    );
  });

  it('< in text', () => {
    expect(renderToContainer(html`a < ${'b'}`)).toMatchInlineSnapshot(
      `<section>a &lt; b</section>`,
    );
  });

  it('after tag-like in text', () => {
    expect(renderToContainer(html`a <1a> ${'b'}`)).toMatchInlineSnapshot(
      `<section>a &lt;1a&gt; b</section>`,
    );
    expect(renderToContainer(html`a <-a> ${'b'}`)).toMatchInlineSnapshot(
      `<section>a &lt;-a&gt; b</section>`,
    );
    expect(renderToContainer(html`a <:a> ${'b'}`)).toMatchInlineSnapshot(
      `<section>a &lt;:a&gt; b</section>`,
    );
  });

  it('text child', () => {
    expect(renderToContainer(html`<div>${'A'}</div>`)).toMatchInlineSnapshot(
      `<section><div>A</div></section>`,
    );
  });

  it('text child of various tag names', () => {
    expect(
      renderToContainer(html`<x-foo>${'A'}</x-foo>`),
    ).toMatchInlineSnapshot(`<section><x-foo>A</x-foo></section>`);
    expect(
      renderToContainer(html`<x=foo>${'A'}</x=foo>`),
    ).toMatchInlineSnapshot(`<section><x=foo>A</x=foo></section>`);
    expect(
      renderToContainer(html`<x:foo>${'A'}</x:foo>`),
    ).toMatchInlineSnapshot(`<section><x:foo>A</x:foo></section>`);
    expect(renderToContainer(html`<x1>${'A'}</x1>`)).toMatchInlineSnapshot(
      `<section><x1>A</x1></section>`,
    );
  });

  it('text after self-closing tag', () => {
    expect(renderToContainer(html`<input />${'A'}`)).toMatchInlineSnapshot(
      `<section><input>A</section>`,
    );
    expect(
      renderToContainer(html`<!-- @ts-ignore --><x-foo />${'A'}`),
    ).toMatchInlineSnapshot(
      `<section><!-- @ts-ignore --><x-foo>A</x-foo></section>`,
    );
  });

  it('text child of element with unbound quoted attribute', () => {
    expect(
      renderToContainer(html`<div a="b">${'d'}</div>`),
    ).toMatchInlineSnapshot(`<section><div a="b">d</div></section>`);
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script a="b" type="foo">${'d'}</script>`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script a="b" type="foo">d</script></section>`,
    );
  });

  it('text child of element with unbound unquoted attribute', () => {
    // prettier-ignore
    expect(renderToContainer(html`<div a=b>${'d'}</div>`)).toMatchInlineSnapshot(`<section><div a="b">d</div></section>`);
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script a=b type=foo>${'d'}</script>`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script a="b" type="foo">d</script></section>`,
    );
  });

  it('renders parts with whitespace after them', () => {
    // prettier-ignore
    expect(renderToContainer(html`<div>${'foo'} </div>`)).toMatchInlineSnapshot(`<section><div>foo </div></section>`);
  });

  it('renders parts that look like attributes', () => {
    expect(
      renderToContainer(html`<div>foo bar=${'baz'}</div>`),
    ).toMatchInlineSnapshot(`<section><div>foo bar=baz</div></section>`);
  });

  it('renders multiple parts per element, preserving whitespace', () => {
    expect(
      renderToContainer(html`<div>${'foo'} ${'bar'}</div>`),
    ).toMatchInlineSnapshot(`<section><div>foo bar</div></section>`);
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
      <section><div>
                <!-- this is a comment -->
                <h1 class="foo">title</h1>
                <p>foo</p>
              </div></section>
    `,
    );
  });

  it('text after element', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<div></div>${'A'}`,
      ),
    ).toMatchInlineSnapshot(`<section><div></div>A</section>`);
  });

  it('renders next templates with preceding elements', () => {
    expect(
      renderToContainer(html`<a>${'foo'}</a>${html`<h1>${'bar'}</h1>`}`),
    ).toMatchInlineSnapshot(
      `<section><a>foo</a><!--{{opastin-placeholder}}--><h1>bar</h1></section>`,
    );
  });

  it('renders expressions with preceding elements', () => {
    // This is nearly the same test case as above, but was causing a
    // different stack trace
    expect(
      renderToContainer(html`<a>${'foo'}</a>${'bar'}`),
    ).toMatchInlineSnapshot(`<section><a>foo</a>bar</section>`);
  });

  it('text in raw text elements', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">${'A'}</script>`,
      ),
    ).toMatchInlineSnapshot(`<section><script type="foo">A</script></section>`);
    expect(
      renderToContainer(
        // prettier-ignore
        html`<style>${'A'}</style>`,
      ),
    ).toMatchInlineSnapshot(`<section><style>A</style></section>`);
    expect(
      renderToContainer(html`<title>${'A'}</title>`),
    ).toMatchInlineSnapshot(`<section><title>A</title></section>`);
    expect(
      renderToContainer(html`<textarea>${'A'}</textarea>`),
    ).toMatchInlineSnapshot(`<section><textarea>A</textarea></section>`);
  });

  it('text in raw text element after <', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">i < j ${'A'}</script>`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script type="foo">i < j A</script></section>`,
    );
  });

  it('text in raw text element after >', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">i > j ${'A'}</script>`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script type="foo">i > j A</script></section>`,
    );
  });

  it('text in raw text element inside tag-like string', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">"<div a=${'A'}></div>";</script>`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script type="foo">"<div a=A></div>";</script></section>`,
    );
  });

  it('renders inside <script>: only node', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">${'foo'}</script>`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script type="foo">foo</script></section>`,
    );
  });

  it('renders inside <script>: first node', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">${'foo'}A</script>`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script type="foo">fooA</script></section>`,
    );
  });

  it('renders inside <script>: last node', () => {
    expect(
      // prettier-ignore
      renderToContainer(html`<script type="foo">A${'foo'}</script>`),
    ).toMatchInlineSnapshot(
      `<section><script type="foo">Afoo</script></section>`,
    );
  });

  it('renders inside <script>: multiple bindings', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">A${'foo'}B${'bar'}C</script>`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script type="foo">AfooBbarC</script></section>`,
    );
  });

  it('renders inside <script>: attribute-like', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">a=${'foo'}</script>`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script type="foo">a=foo</script></section>`,
    );
  });

  it('text after script element', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script></script>${'A'}`,
      ),
    ).toMatchInlineSnapshot(`<section><script></script>A</section>`);
  });

  it('text after script element with binding', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">${'A'}</script>${'B'}`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script type="foo">A</script>B</section>`,
    );
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">1${'A'}</script>${'B'}`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script type="foo">1A</script>B</section>`,
    );
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">${'A'}1</script>${'B'}`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script type="foo">A1</script>B</section>`,
    );
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">${'A'}${'B'}</script>${'C'}`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script type="foo">AB</script>C</section>`,
    );
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo">${'A'}</script><p>${'B'}</p>`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script type="foo">A</script><p>B</p></section>`,
    );
  });

  it('text after style element', () => {
    expect(
      // prettier-ignore
      renderToContainer(html`<style></style>${'A'}`),
    ).toMatchInlineSnapshot(`<section><style></style>A</section>`);
  });

  it('text inside raw text element, after different raw tag', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo"><style></style>"<div a=${'A'}></div>"</script>`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script type="foo"><style></style>"<div a=A></div>"</script></section>`,
    );
  });

  it('text inside raw text element, after different raw end tag', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo"></style>"<div a=${'A'}></div>"</script>`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script type="foo"></style>"<div a=A></div>"</script></section>`,
    );
  });

  it('renders inside raw-like element', () => {
    expect(
      renderToContainer(html`<scriptx>${'foo'}</scriptx>`),
    ).toMatchInlineSnapshot(`<section><scriptx>foo</scriptx></section>`);
  });

  it('attribute after raw text element', () => {
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script></script><div a=${'A'}></div>`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script></script><div a="A"></div></section>`,
    );
  });

  it('unquoted attribute', () => {
    expect(renderToContainer(html`<div a=${'A'}></div>`)).toMatchInlineSnapshot(
      `<section><div a="A"></div></section>`,
    );
    expect(
      renderToContainer(html`<div abc=${'A'}></div>`),
    ).toMatchInlineSnapshot(`<section><div abc="A"></div></section>`);
    expect(
      renderToContainer(html`<div abc=${'A'}></div>`),
    ).toMatchInlineSnapshot(`<section><div abc="A"></div></section>`);
    expect(
      renderToContainer(html`<input value=${'A'} />`),
    ).toMatchInlineSnapshot(`<section><input value="A"></section>`);
    expect(
      renderToContainer(html`<input value="${'A'}${'B'}" />`),
    ).toMatchInlineSnapshot(`<section><input value="AB"></section>`);
  });

  it('quoted attribute', () => {
    expect(
      renderToContainer(html`<div a="${'A'}"></div>`),
    ).toMatchInlineSnapshot(`<section><div a="A"></div></section>`);
    expect(
      renderToContainer(html`<div abc="${'A'}"></div>`),
    ).toMatchInlineSnapshot(`<section><div abc="A"></div></section>`);
    expect(
      renderToContainer(html`<div abc="${'A'}"></div>`),
    ).toMatchInlineSnapshot(`<section><div abc="A"></div></section>`);
    expect(
      renderToContainer(html`<div abc="${'A'}/>"></div>`),
    ).toMatchInlineSnapshot(`<section><div abc="A/&gt;"></div></section>`);
    expect(
      renderToContainer(html`<input value="${'A'}" />`),
    ).toMatchInlineSnapshot(`<section><input value="A"></section>`);
  });

  it('second quoted attribute', () => {
    expect(
      renderToContainer(html`<div a="b" c="${'A'}"></div>`),
    ).toMatchInlineSnapshot(`<section><div a="b" c="A"></div></section>`);
  });

  it('two quoted attributes', () => {
    expect(
      renderToContainer(html`<div a="${'A'}" b="${'A'}"></div>`),
    ).toMatchInlineSnapshot(`<section><div a="A" b="A"></div></section>`);
  });

  it('two unquoted attributes', () => {
    expect(
      renderToContainer(html`<div a=${'A'} b=${'A'}></div>`),
    ).toMatchInlineSnapshot(`<section><div a="A" b="A"></div></section>`);
  });

  it('quoted attribute multi', () => {
    expect(
      renderToContainer(html`<div a="${'A'} ${'A'}"></div>`),
    ).toMatchInlineSnapshot(`<section><div a="A A"></div></section>`);
  });

  it('quoted attribute with markup', () => {
    expect(
      renderToContainer(html`<div a="<table>${'A'}"></div>`),
    ).toMatchInlineSnapshot(
      `<section><div a="&lt;table&gt;A"></div></section>`,
    );
  });

  it('text after quoted bound attribute', () => {
    expect(
      renderToContainer(html`<div a="${'A'}">${'A'}</div>`),
    ).toMatchInlineSnapshot(`<section><div a="A">A</div></section>`);
    expect(
      renderToContainer(
        // prettier-ignore
        html`<script type="foo" a="${'A'}">${'A'}</script>`,
      ),
    ).toMatchInlineSnapshot(
      `<section><script type="foo" a="A">A</script></section>`,
    );
  });

  it('text after unquoted bound attribute', () => {
    expect(
      renderToContainer(html`<div a=${'A'}>${'A'}</div>`),
    ).toMatchInlineSnapshot(`<section><div a="A">A</div></section>`);
    // prettier-ignore
    expect(
      renderToContainer(html`<script type="foo" a=${'A'}>${'A'}</script>`)
    ).toMatchInlineSnapshot(`<section><script type="foo" a="A">A</script></section>`);
  });

  it('inside start tag', () => {
    expect(renderToContainer(html`<div ${`a`}></div>`)).toMatchInlineSnapshot(
      `<section><div a=""></div></section>`,
    );
  });

  it('inside start tag x2', () => {
    // We don't support multiple attribute-position bindings yet, so just
    // ensure this parses ok
    expect(
      renderToContainer(html`<div ${`a`} ${`a`}></div>`),
    ).toMatchInlineSnapshot(`<section><div a=""></div></section>`);
  });

  it('inside start tag after quoted attribute', () => {
    expect(
      renderToContainer(html`<div a="b" ${`c`}></div>`),
    ).toMatchInlineSnapshot(`<section><div a="b" c=""></div></section>`);
    expect(
      renderToContainer(html`<script a="b" ${`c`}></script>`),
    ).toMatchInlineSnapshot(`<section><script a="b" c=""></script></section>`);
  });

  it('inside start tag after unquoted attribute', () => {
    // prettier-ignore
    expect(renderToContainer(html`<div a=b ${`c`}></div>`)).toMatchInlineSnapshot(`<section><div a="b" c=""></div></section>`);
  });

  it('inside start tag before unquoted attribute', () => {
    // bound attributes always appear after static attributes
    expect(
      renderToContainer(html`<div ${`c`} a="b"></div>`),
    ).toMatchInlineSnapshot(`<section><div c="" a="b"></div></section>`);
  });

  it('inside start tag before quoted attribute', () => {
    // bound attributes always appear after static attributes
    expect(
      renderToContainer(html`<div ${`c`} a="b"></div>`),
    ).toMatchInlineSnapshot(`<section><div c="" a="b"></div></section>`);
  });

  it('"dynamic" tag name', () => {
    expect(renderToContainer(html`<${'A'}></${'A'}>`)).toMatchInlineSnapshot(
      `<section><a></a></section>`,
    );
  });

  it('malformed "dynamic" tag name', () => {
    // `</ ` starts a comment
    expect(renderToContainer(html`<${'A'}></ ${'A'}>`)).toMatchInlineSnapshot(
      `<section><a><!-- A--></a></section>`,
    );
  });

  it('binding after end tag name', () => {
    expect(renderToContainer(html`<div></div ${'A'}>`)).toMatchInlineSnapshot(
      `<section><div></div></section>`,
    );
    expect(
      renderToContainer(html`<div></div ${'A'}>${'B'}`),
    ).toMatchInlineSnapshot(`<section><div></div>B</section>`);
  });

  it('comment', () => {
    expect(renderToContainer(html`<!--${'A'}-->`)).toMatchInlineSnapshot(
      `<section><!--A--></section>`,
    );
  });

  it('comment with attribute-like content', () => {
    expect(renderToContainer(html`<!--${'A'}-->`)).toMatchInlineSnapshot(
      `<section><!--A--></section>`,
    );
  });

  it('comment with element-like content', () => {
    expect(
      renderToContainer(html`<!-- <div>${'A'}</div> -->`),
    ).toMatchInlineSnapshot(`<section><!-- <div>A</div> --></section>`);
  });

  it('text after comment', () => {
    expect(renderToContainer(html`<!-- -->${'A'}`)).toMatchInlineSnapshot(
      `<section><!-- -->A</section>`,
    );
  });

  it('replaces existing content', () => {
    container.append(document.createElement('div'));
    expect(renderToContainer(html`<span></span>`)).toMatchInlineSnapshot(
      `<section><span></span></section>`,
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
    ).toMatchInlineSnapshot(`<section><div></div><span></span></section>`);
  });
});
