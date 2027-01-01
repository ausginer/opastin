# Plan: the conditions on a template's static HTML

The plan for #13. Its contract is `repo:RD-17`, which supersedes `repo:RD-16`.

**What it delivers.** The published conditions of `parts` are complete: a template that meets them gives the same page from the server and in the browser.

**The existing solution that it applies.** What `parts` can't promise is a condition on the caller, which the JSDoc of `Template` and _What you guarantee_ in the package's `README.md` publish and nothing checks. The unit changes sentences in these two lists, and adds rows to `tests/parser.browser.test.ts`, beside the ones for a line feed that opens an element. It has no new mechanism and stays in one package, so one architect session does all of it.

**Approach.** The conditions change and `renderToString` doesn't, for the reasons in `repo:RD-17`. The two lists say the same in the same order. The new conditions come before the one on the nesting.

## Work

1. The JSDoc of `Template` and the `README.md`.
2. The rows of #13, and its witness as an entry of [`witnesses.mjs`](checks/parts-1/witnesses.mjs).
3. `.agents/docs/architecture.md` names `repo:RD-17` in place of `repo:RD-16`.
4. The status of `repo:RD-17`, once the pull request has its number.

**The unit owes a feature proof,** in the three engines, because the conditions rest on the parser.

## Readings

[parts-6](checks/parts-6/README.md): do the conditions cover the templates of #13, and every other one? The first wording of #13 didn't, so its body has an amendment. Its witness has one too: with only `&lt;` taken for `<`, the rows pass, because the text ends with `&gt;`.
