# Documentation model

A document's home is decided by **what makes it wrong**, not by what it is about.

Four things go wrong in four different ways. Mixing them makes a reader diff a policy against itself to find the current rule, lets copies of a convention drift, and lets decision narrative outweigh a published type surface.

| Kind | Answers | Goes wrong when | Home |
| --- | --- | --- | --- |
| **Convention** | What do I write? | someone decides to write it differently | `.agents/docs/`, `CONTRIBUTING.md` Part I |
| **Policy** | What may I spend, and what must I prove? | a measurement falsifies it | `CONTRIBUTING.md` Part II |
| **Operation** | How do I run things here? | the tooling changes | `AGENTS.md`, `CLAUDE.md`, `.agents/docs/`, `.claude/` |
| **Record** | Why is it like this? | never — it is what happened | `packages/*/.plan/`, `.plan/` |

The record is the only one of the four that is **append-only**. The other three are **current-state**: they are rewritten in place, and their rules do not carry what they used to say. A closing change record, kept apart from the rules, is the one exception; this document's is §9.

That single asymmetry produces every rule below.

---

## 1. Current-state documents state the current state

A rulebook that keeps its withdrawn rules asks the reader to compute the rule before applying it. That is a cost paid on every read, by every reader, to serve one reader who wanted to know what changed — and that reader has a record.

- **No strikethrough.** A struck sentence is a claim the reader must first determine is false.
- **No dates on rules.** A rule is in force or it is not; when it came into force is a record question.
- **No amendment narrative.** _Corrected on…_, _this section used to argue…_, _sharpened…_ are all the record's voice.
- **No rejected alternatives.** Why the other design lost is the most valuable thing in the record and the least useful thing in a rulebook.
- **No worked examples carrying live numbers.** See §4.

What survives the move is not the argument but its **conclusion**, and conclusions are usually one sentence.

### The one thing the record cannot replace

A rule that a **measurement falsified** must say so, or the same measurement gets commissioned again. The satisfying form is a single evidence line under the rule, naming the finding and linking the record — not the argument, and never the falsified wording:

> Measured: thirteen exported numeric constants cost a bundling consumer 0 B and 0 modules — followed by a link to the record.

One line, and the reader who wants the fourteen compositions follows the link.

---

## 2. Citations bind section numbers, not sentences

Citations in this repository address a section number, such as `§1.1`, `§4` or `§13`, and not a struck sentence.

So the compatibility obligation a current-state document actually carries is **numbering stability**, and struck text does nothing for it:

- **A section number is permanent once anything cites it.** Numbers are never reused and never re-sorted. A section whose rule is withdrawn keeps its number and says what replaced it in one line.
- **New rules take the next free number**, even where a lower one would read better.
- **Renumbering is a breaking change** to every citing document and is done, if ever, with the citations updated in the same commit.

---

## 3. One copy, and it is vendor-neutral

Two files holding the same conventions drift, and the drift is silent because neither is wrong on its face.

- **`AGENTS.md` is the durable root.** Vendor-neutral name, read by humans and by every agent harness that can be pointed at a file.
- **`CLAUDE.md` imports it** with a bare `@AGENTS.md` line and adds only what is specific to Claude Code — tool-availability protocol, sub-agent policy. It states no convention of its own.
- **`.agents/docs/` holds the conventions and operating procedures**, one subject per file, referenced rather than resident and named by the role or reader that needs each one.

### Residency is a real property and costs real context

An imported file is loaded into every agent's prompt whether or not it is needed, and that cost is charged to every role the harness starts — including roles that neither write code nor consult the rule. A referenced file is read only when someone goes looking. So the arrangement is a **routed knowledge base**: a small always-prepended bootstrap, and chunks retrieved by the role that needs them.

- **Prepend only what must fire before a routing decision exists** — restrictions on irreversible or outward-facing operations, and enough orientation for a role-less session to find everything else. A resident index of chunks that roles already name is creep, not orientation.
- **Everything else is a chunk**, named by the role that needs it at the trigger where it becomes relevant: at start, before writing findings, before finalizing, or on a stated condition.
- **Content too small for a retrieval to pay for itself goes inline** in the role that owns it. A retrieval costs a call and a result as well as the text, so below some size a separate file is more expensive than the duplication it avoids. The threshold is an engineering estimate rather than a measurement; keep it in the record, not here.
- **A chunk is the smallest unit never partially needed.** If a role routinely wants half a file, the file is too coarse.
- **Role definitions and the resident files store the edges.** A role definition names what that role retrieves; `AGENTS.md` and `CLAUDE.md` name what a role-less session or every writer needs. A chunk states its purpose and trigger in a one-line retrieval header; it does not enumerate its readers, because a second copy of the graph is a consistency problem rather than a witness. _Who reads this?_ is derived from those files.

A large document with permanent section numbers is addressable without being loaded whole: extraction terminates at the next heading of the same or higher level, so a stable address never requires stable adjacency.

Imports are resolved relative to the importing file and nest up to four hops. **A bare `@path` line is expanded only in the resident files** — inside a role definition under `.claude/agents/` it stays literal text, so a role states its dependencies as read instructions.

**A path inside backticks is not an import.** That is the mechanism by which this document can name `@AGENTS.md` without loading it, and it is also the trap: un-backticking a path in prose silently adds a file to every agent's context. Write bare `@` lines only where residency is the intent, and keep them together so the resident set is readable at a glance.

---

## 4. A durable rule cites a record; it does not copy the record's numbers

A number has an owner — the instrument that produces it and the pass that re-bases it. A copy of that number in a rulebook has neither, so it goes stale without anything failing.

A rule can stay durable and correct while its illustration goes stale. A figure from one file is a fact about that file, and facts about files belong to those files.

- **State the rule generically.** _A deliberately tight row is tight on purpose_ needs no byte figure.
- **Where a figure is the evidence, link it** rather than transcribing it.
- **Anonymised is not the same as durable.** _One package carries…_ still goes stale; it just makes the staleness harder to find.

**A list has an owner too.** A current-state document doesn't repeat a list that the repository, git or a command gives, such as the packages, the slots or the labels. It names the source, so an item can come and go without an edit here. A table that says what its source doesn't, such as what each role owns, isn't a copy.

---

## 5. Source comments

The audience split is **mechanical**, and it is worth stating in those terms because it removes the judgment call:

> A JSDoc block attached to a declaration that appears in a published `.d.ts` is **consumer documentation and part of the shipped surface**. Everything else — line comments, JSDoc on declarations that do not survive the declaration prune, internal module headers — is a **maintainer note**.

The two have different readers, different obligations and different costs.

### 5.1 Published JSDoc

It ships. It is fetched at install, rendered on hover in a consumer's editor, and published by TypeDoc.

**It contains only what a reader outside this repository can act on.** §1's current-state rules apply, so it carries no strikethrough or supersession.

- Present tense, describing what the declaration is and what the caller must guarantee.
- **Preconditions the compiler cannot state belong here and are load-bearing** — _its coordinates must both be finite_, _a duration is finite_, _the elements are distinct_. `CONTRIBUTING.md` §1.1 deletes runtime guards on the strength of these sentences existing, so deleting one silently converts a documented boundary into an undocumented one.
- **No internal identifiers**: no `RD-` numbers, no `§` citations of internal documents, no `.plan/` links, no phase numbers, no dates, no commit references.
- **No rejected alternatives, and no defence of the design.** A consumer cannot act on why the other shape lost.

Length is proportional to what the caller must do — never to what it took to decide.

### 5.2 Internal comments

They do not ship, so they are free of install weight and consumer confusion. They are not free of the current-state rule, because the reader is someone changing this code now.

- **State a constraint that holds and the consequence of breaking it.** _Neither 12 nor 13 is reused: a stage constant is inlined into a consumer's build_ is a working comment. It stops a specific edit.
- **One bare pointer is allowed** — `(RD-74)`, or a finding's `(#228)` — as an index entry into the record or the finding's issue. It carries no argument; it says where the argument is.
- **No dates, no phase numbers, no review-file narration, no vote counts.**
- **Argue for what is, never about what was.** A comment may say why the current shape is the right one and what the obvious alternative gets wrong — that is a constraint on the next edit, stated where the edit happens. It may not narrate that the alternative was considered, by whom, or when. State the alternative's property, not the deliberation: _ignoring X is not an optimisation of the 2-D rule; it is a different and better answer for a list_ needs no history to do its work.
- **Length is not the test.** A rationale is as long as the mistake it prevents is attractive. §5.3's first question decides these, and it decides them the same way whether the comment is one line or thirty.

### 5.3 Two tests

For deciding whether a sentence is a comment at all:

> If this became false tomorrow, is deleting it enough — or would someone have to be **told** it used to be true?

Deleting is enough → comment. Someone must be told → record entry.

This is the question that separates a design rationale from a decision record, and it separates them by **tense**. _Why this module is not the other one with a flag_ survives merging the two modules by being deleted; nobody is owed the news. _This constant was renamed and its value did not move_ cannot be deleted, because the value is a promise someone already compiled.

For deciding whether a sentence belongs in published JSDoc:

> Could a reader act on this **without access to this repository**?

No → it is not consumer documentation, whatever it is attached to.

---

## 6. What the record is for

Everything the four rules above evict. The record is where a repository's actual reasoning lives, and none of this diminishes it:

- the argument, the alternatives and why each lost;
- the measurement, its instrument, its injection and its numbers;
- the wording a rule used to carry, with the date it changed and what falsified it;
- the finding that reopened a settled question.

A record entry is **append-only and dated**, and a superseded entry is amended in place with its supersession named rather than rewritten. The obligation runs the other way from the current-state documents: a record that quietly drops what it used to say has destroyed the only copy.

### A decision is atomic

A **substantive** amendment — one that changes what the decision requires of the code — mints a new decision that supersedes the old one, and the old one goes inactive. A **non-substantive** edit — wording, a corrected citation, a re-pointed link — is made in place under the rule above, with no new id.

The distinction is what lets a status be read per decision rather than per sentence. A decision amended in place is partly in force and partly not, and no instrument can tell a reader which half a given mechanism rests on.

**Nothing may be deleted from a current-state document or a source comment into the record unless the record already carries it.** Where it does not, it is written there first, in the same change.

### A finding is an issue

A finding is a GitHub issue, as [`findings.md`](findings.md) says, and not a record entry. Its body is current-state text under §1: it states the contract in force and nothing about what it used to say. Its amendments are comments, and they are append-only, so the issue keeps what the body used to say. The record keeps the decisions, plans, readings and evidence that a finding names.

### A decision's status

**A decision's status is a sentence, and it is kept current.** It is in the paragraph after the decision's heading, and an amendment's status is in the amendment's own paragraph. It says whether the decision holds in the code: unimplemented, with the unit that implements it, or implemented, with the pull request. A dated note is history: it is true on its date, and isn't brought up to date.

**The pull request that implements a decision, or one of its amendments, updates that sentence itself.** The implementer adds _"**Implemented** by #N"_ after the sentence, in a commit after it opens the pull request, and says which part when the pull request implements only part. Until the pull request has its number, the sentence stays unimplemented: a status never names a branch, which is deleted on merge. The sentence that it follows stays as written. The edit is non-substantive, so it mints no decision, and the implementer makes it. Its commit changes only a record, so it can carry `[noci]`.

**The implementing branch names no merge:** no _"not yet merged"_, no _"when #N merges"_, and no merge commit, which the branch can't know. Its sentence is on the branch with the implementation, so it reaches `main` when the implementation does, and it never reaches `main` if the pull request closes unmerged. `#N` leads to the merge. A status that waits for the merge goes stale when the merge happens. **A correction written after the merge,** when an audit finds a stale status, names the merge it read, as _"**Implemented** by #N, merged <date> as `<commit>`"_. That merge has happened, so the sentence stays true.

**A decision that holds without code,** such as an owner's setting or a rule in a document, is updated by whoever records that it holds, in the same pull request.

**A review reads the sentence.** A pull request that implements a decision and leaves its status unimplemented has a finding.

---

## 7. Witnesses

A convention with no instrument is a convention that decays, and the classes above differ in how checkable they are.

| Property | Instrument |
| --- | --- |
| No internal identifier reaches a published `.d.ts` | a pattern assertion over the built declaration set, in the package's node suite |
| Links in Markdown resolve | none available; checked manually or by a scratch script, and reported as that |
| Section numbers are never reused | none available; held by the rule in §2 |
| The routing graph closes | none available, so this is intended rather than enforced: every file carrying a retrieval header is named by a role definition or a resident file, and every path a role names resolves |

**Report a figure before budgeting it.** A ceiling whose calibrating injection cannot be re-run is not calibrated.

---

## 8. Where things are

| Path | Kind |
| --- | --- |
| `AGENTS.md` | Operation — the durable root and the only copy; the always-prepended bootstrap |
| `CLAUDE.md` | Operation — Claude Code overlay, imports the root; also prepended |
| `CONTRIBUTING.md` | Convention and Policy — source shape and the size and ownership policy. Referenced, not resident: read whole by the roles that apply the whole rulebook and retrieved by section otherwise. Part II's sections are permanently numbered |
| `.agents/docs/documentation.md` | Convention — this document |
| `.agents/docs/review-findings.md`, `answering-findings.md`, `handoff.md` | Convention and Operation — routed chunks; each carries a retrieval header naming its trigger |
| `.agents/docs/agent-workflow.md` | Operation — how the roles are arranged, how a unit is accepted and how a sweep is run. Coordinator and human documentation; a role reads only the sections that its definition names |
| `.agents/docs/coordinator.md`, `coordinator-setup.md` | Operation — how the coordinator works, how prompts and closing messages travel, and how sessions are started and reused |
| `.agents/docs/work-queue.md` | Operation — the rules for the work queue on GitHub |
| `.agents/docs/findings.md` | Operation — how an issue that is a finding is written, read, amended and closed |
| GitHub Issues and the `Opastin Board` project | The work queue — what is next and whom it waits on, never a reason (`work-queue.md`), except an issue with a `tier:` label, whose body is its contract (`findings.md`) |
| Other files under `.agents/docs/` | Convention, operation or design reference — consulted, not resident |
| `.claude/agents/` | Operation — the role definitions, and the store of `role → chunk` edges |
| `packages/*/.plan/` | Record — that package's. A finding is an issue (`findings.md`) |
| `.plan/` | Record — the repository's, under the `repo` scope. Each decision is a file in `.plan/decisions/`. A finding is an issue (`findings.md`) |
| `packages/*/README.md` | Consumer documentation for that package |

This document is itself governed by the model it describes: §§1–8 state the rules in force, and §9 alone carries what the document used to say.

---

## 9. Change record

What this document used to say, and what changed it. Section numbers are permanent, so every entry names one.

| Date | Section | Change |
| --- | --- | --- |
| 2026-12-30 | All | **Adopted** from material-x, with the parts that name its packages left out. Record: `repo:RD-1` |
