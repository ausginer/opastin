#### RD-9 — An error is reported, and the place that it hit stays as it was

2027-01-01. Unimplemented: #6 implements it, by the [plan](../runtime-plan.md). **Implemented** by #15. **Superseded** by `repo:RD-22` on the same day. Its reasons and its readings stand.

**Decision.** An error that comes from a component after its mount goes to the platform's `reportError`, and everything else goes on. An error during the first render goes to the caller. There is no error boundary.

##### RD-9 §Properties

1. **On the server,** an error in `init` or in a view leaves `renderToString`. There is no part of a string.
2. **During `mount` and `hydrate`,** an error in `init` or in a view leaves the call. What was made has ended, and the host still shows what it showed before.
3. **Later,** an error in a view's expression, or while a branch, a row or a component is made, is reported. The place keeps its nodes, and gets the next value of its expression, condition or list as usual. What was made halfway has ended.
4. **An error in `runtime`, in the function that it returned or in an `effect` of the package is always reported,** also during the mount. The other instances go on. What `runtime` made before it failed ends with the instance, as usual.
5. **The code that writes a signal never gets an error of a view or of an effect.** Its next line runs.
6. **An error in a branch or a row that the same update removes isn't reported.** The view wouldn't have run that code (`repo:RD-19` property 7, and property 22 says how far this reaches).
7. **A repaired `Mismatch` is reported.** The page is right, but it was rendered twice, and the cause is a defect.

**Why the writer doesn't get it.** With `@preact/signals-core` alone, a view that fails throws out of `text.value = …` in some event listener, which then stops in the middle. The listener's author can't know that view. The other effects do run ([effects.txt](../checks/runtime-1/effects.txt)).

**Why `reportError`.** The platform treats it as it treats an uncaught error in a listener: the console shows it, and the `error` event of `window` gives it to the application and to a test runner. It costs no code for messages (`CONTRIBUTING.md` §1.3).

**Why no boundary.** What an application expects to fail, such as a translation service or a missing voice, is a state of the model with its own text on the page (`repo:RD-8`). What is left is defects. For them, the last good content is better than an empty page, and a listener of `error` can show one message for the whole application. A boundary can be added later without changing a component.

**What lost:** to remove the component that failed, because it takes away what the user reads or has typed; and to end the whole mount, because one wrong row would end the page.
