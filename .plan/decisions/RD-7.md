#### RD-7 — Hydration without markers, for templates with custom elements

2027-01-01. It supersedes `repo:RD-6`. **Superseded** by `repo:RD-13` on 2027-01-01, before it was implemented. Its reasons and its readings stand.

**What changed.** The first application uses the `mx-*` elements, and everything in it is made with ydinjs. This is known since 2026-12-31. So custom elements are the normal content of a template and not a special case, and real ones were tried against `repo:RD-6` in Chromium, Firefox and WebKit ([mx-elements.txt](../checks/template-1/mx-elements.txt)). The idea holds. Properties 2, 5, 6, 7, 8, 9 and 11 change, and the others are the same. The numbers are those of `repo:RD-6`.

**Decision.** A template is static HTML with typed holes. The server joins it with values into a string that has no comment and no attribute for the framework. The browser computes the same values and walks the server's nodes in document order, together with the template. A group's value says how many nodes the group has.

##### RD-7 §Properties

**The template**

1. **One value describes a template for both sides.** It has one root or several.
2. **A hole is one of these:** an attribute's whole value; a property; the whole content of an element; a place among other nodes; the element itself, for a ref. A property hole names the property, says what the server writes for it, which is an attribute, the element's text, or nothing, and says whether the user can change it. This holds for every element: `parts` has no list of elements or properties.
3. **A place among nodes, and an element's content, hold** nothing, text, a template with its values, or a keyed list. One place can change between nothing, text and a template with one or more roots. A row of a list has one root element.

**The server's string**

4. **The parser gives back the exact value** of every text and attribute hole. So `&`, `<`, `>` and `"` are escaped, a carriage return is written as `&#13;`, and a line feed that opens a `pre`, `listing` or `textarea` is written twice.
5. **What `parts` can't promise is a condition on the caller,** written in the published JSDoc and not checked:
   - no hole inside `script`, `style` or another element whose text the parser doesn't decode;
   - no NUL character in a value;
   - the template writes the elements that the parser would add, such as `tbody`;
   - a URL in an attribute is safe. `javascript:` isn't filtered;
   - a template's root isn't an element that belongs inside `svg` or `math`. A whole `<svg>` in a template is fine;
   - a template has no declarative shadow root. One that a later step adds to the finished page is fine: the page's parser takes it out of the child nodes;
   - a property that the user can change gets a value that the property reads back, such as a string for `value` of an `input`.

**The browser**

6. **Fresh nodes equal the server's:** for any template and values, the DOM is what the parser makes of the server's string. Two things don't count: what a place holds while it is empty (property 8), and an attribute that an element gives itself.
7. **Updates end in the same place:** after any sequence of writes, the DOM is what the server's string for the last values gives, with the same two exceptions.
8. **Hydration of matching HTML changes no element.** It adds, removes and moves none, and writes no attribute and no property that the server wrote, not even an equal value. It only splits text that the parser joined, and marks a place that is empty. A property that the server couldn't write is set. **What marks an empty place isn't content:** no slot is assigned it, and `:empty` still matches. This holds after hydration, in fresh nodes and after an update, and an empty string is an empty place too.
9. **HTML that doesn't match is reported, not repaired.** The walk throws `Mismatch`, before it has changed an element. The caller decides how much to render again. A missing or extra node, another element, another text and another value of an attribute hole don't match. Static attributes aren't compared, and neither are attributes that the template doesn't name.
10. **Text of any length hydrates.** A parser may split one text into several nodes.
11. **A property that the user can change keeps the user's value** at hydration, and the caller learns that it differs, on a custom element as on an `input`. An update compares with the DOM and not with the last value written, and doesn't write an equal value.
12. **A row whose key stays keeps its element,** and rows whose order doesn't change aren't moved. Two rows with one key are outside the contract.
13. **A custom element that is defined when its template is used** is upgraded before anything is written to it. An application imports its elements before it mounts, and before it hydrates. An element that is defined later is outside the contract.
14. **A removed row or template tells its creator once.** `parts` itself has nothing to clean up.

**Why an empty place changes.** `repo:RD-6` let hydration put an empty text node there, as the prototype does. A text node is assigned to the default slot of the element around it, even when it is empty. So a slot's fallback content disappears, and `mx-list-item` sets its state for a filled slot. A component with `{note && <Note />}` inside such an element would look different only because the place exists. An empty comment is not assigned, and `:empty` ignores it. The comment is made in the browser and only for a place that is empty, so the server's HTML still has none. The price is that a place swaps one node when its text becomes empty or stops being so.

**Why an equal value isn't written.** `mx-text-field` follows its `value` attribute until a script writes the property. A write of the same value would end that, and `input` has the same rule.

**Why attributes of the element's own don't count.** `mx-checkbox`, `mx-switch`, `mx-select`, `mx-menu` and `mx-menu-item` give themselves a `tabindex` or a `popover` when they connect, unless the page wrote one. One case is given up: an attribute hole for such an attribute whose value is absent reads as a mismatch, and the component renders again. The result is correct, and no real template with it is known.

**What stays from `repo:RD-6`:** why there are no markers, why any difference is a mismatch, and the readings of the parsers and of the prototype.

**What the elements don't need.** None of the 20 element types that were tried changes its child nodes, so the walk needs nothing for them. A moved row keeps the field's value and loses the focus, as with native elements, and a row that isn't moved keeps the focus.
