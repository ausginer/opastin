#### RD-6 — The server's HTML has no markers, and hydration reads it with the template and the values

2026-12-31. **Superseded** by `repo:RD-7` on 2027-01-01, before it was implemented. Its reasons and its readings stand, except for the empty text node in property 8.

**Decision.** A template is static HTML with typed holes. The server joins it with values into a string that has no comment and no attribute for the framework. The browser computes the same values and walks the server's nodes in document order, together with the template. A group's value says how many nodes the group has.

Properties 5, 10 and 13 are new against the prototype, and so are the parts of 2, 3 and 4 that the end of this record names. The parser forces most of them.

##### RD-6 §Properties

**The template**

1. **One value describes a template for both sides.** It has one root or several.
2. **A hole is one of these:** an attribute's whole value; a property; the whole content of an element; a place among other nodes; the element itself, for a ref. A property hole names the property and what the server writes for it: an attribute, the element's text, or nothing. The first is for `value` and `checked` of an `input`, the second for `value` of a `textarea`, and the third for a property that HTML can't express.
3. **A place among nodes, and an element's content, hold** nothing, text, a template with its values, or a keyed list. One place can change between nothing, text and a template with one or more roots. A row of a list has one root element.

**The server's string**

4. **The parser gives back the exact value** of every text and attribute hole. So `&`, `<`, `>` and `"` are escaped, a carriage return is written as `&#13;`, and a line feed that opens a `pre`, `listing` or `textarea` is written twice.
5. **What the string can't promise is a condition on the caller,** written in the published JSDoc and not checked:
   - no hole inside `script`, `style` or another element whose text the parser doesn't decode;
   - no NUL character in a value;
   - the template writes the elements that the parser would add, such as `tbody`;
   - a URL in an attribute is safe. `javascript:` isn't filtered;
   - a template's root isn't an element that belongs inside `svg` or `math`. A whole `<svg>` in a template is fine.

**The browser**

6. **Fresh nodes equal the server's:** for any template and values, the DOM is what the parser makes of the server's string.
7. **Updates end in the same place:** after any sequence of writes, the DOM is what the server's string for the last values gives.
8. **Hydration of matching HTML changes no element.** It adds, removes and moves none and writes no attribute. It only splits text that the parser joined, and adds an empty text node where a group is empty. A property that the server couldn't write is set.
9. **HTML that doesn't match is reported, not repaired.** The walk throws `Mismatch`, before it has changed an element. The caller decides how much to render again. A missing or extra node, another element, another text and another value of an attribute hole don't match. Static attributes aren't compared.
10. **Text of any length hydrates.** A parser may split one text into several nodes.
11. **A property that the user can change keeps the user's value** at hydration, and the caller learns that it differs. An update compares with the DOM and not with the last value written.
12. **A row whose key stays keeps its element,** and rows whose order doesn't change aren't moved. Two rows with one key are outside the contract.
13. **A custom element that is defined when its template is used** is upgraded before anything is written to it. An application imports its elements before it mounts. An element that is defined later is outside the contract.
14. **A removed row or template tells its creator once.** `parts` itself has nothing to clean up.

**Why no markers.** The page stays the HTML that an author would write, a selector such as `:empty` or `:first-child` works, and the group's size is known anyway, because both sides compute the same values. The price is that both sides must agree exactly, hence properties 4, 9 and 10. The common alternative is a comment at each group, which finds the places without the values but leaves the comments in the page.

**Why any difference is a mismatch.** One rule covers all cases, and a differing attribute often means that the rows are shifted. The nearest component renders again, so the damage is small: in the prototype, one renamed country renders one row again.

**Read.** Chromium 158, Firefox 159 and Playwright's WebKit 27.2.

- **The prototype's idea holds in all three.** The country tests give the same results in each, for the nested, the hand-written and the alien-signals variant: 80 of 80 fresh renders, 80 of 80 updates, no element changed in 12 hydrations, all mismatches found and repaired ([country.txt](../checks/architecture-1/country.txt)). Until now they had run in Chromium only.
- **Three kinds of valid text break it** ([parser.txt](../checks/architecture-1/parser.txt)):
  - `\r\n` in a value: the parser turns it into `\n`, in every engine, in text and in attributes. Text from a Windows file has it;
  - a line feed at the start of `pre` or `textarea`: the parser drops it, in every engine;
  - a text longer than 65,536 characters among other nodes: WebKit makes several nodes of it. Chromium and Firefox make one.
- **`cloneNode` on a template leaves a defined custom element not upgraded,** so a written property hides the class's accessor, in every engine. `document.importNode` upgrades it. For 1,000 table rows the two take the same time within the reading's noise.
- **`moveBefore`** would keep the state of a moved row, such as a playing `audio`. WebKit doesn't have it, so rows move with `insertBefore`.

**What the prototype lacks:** properties 4 (carriage return and first line feed), 10 and 13; in 2, the server's text for a `textarea`, and the write of a property that the server left out; in 3, text or several roots as a branch of a condition. The last one closes open question 4 of the prototype's findings.
