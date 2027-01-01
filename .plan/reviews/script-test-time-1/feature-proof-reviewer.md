# Feature proof: the script tests don't depend on the machine's load

**The [recheck](#recheck) at `70f7b1f` accepts the unit.** What follows up to there is the first proof.

**Verdict of the first proof: both required properties of #9 revision 2 hold,** at `94e22674a39e4268cd840cb1b33c0563b708a93e` (pull request #16), read against `main` at `4dcaf5c`. **One finding blocks:** the unit makes one of the tests that it changed blind to the behavior in its name.

**Contract:** the two properties of #9 revision 2, with their witnesses. The finding names no decision.

## Scope

**Covered:** the whole diff; every limit and every wait in the script tests, and the limits in the scripts that they run; both witnesses; the four tests whose own times changed; every script test, unmutated.

**Not covered:** the ten runs in a row of property 1's witness, and the whole suite at a load of about 100. Both are read from the author's `load.txt`.

**Engines:** every changed test file is a Node test of the project `repo`, so no browser runs it, and nothing was run in the three engines.

## What holds

- **Property 1.** At a load average of 97 to 119 on 12 cores, the two named tests passed in two runs of two. They failed in two of two on `main`, and in two of two on the repaired tree without its `testTimeout`. So the limit is what repairs them.
- **Property 2.** With `coordinator.sh` running a command that never ends, both tests failed at 120 s and the run exited with 1 after 244 s. A `beforeAll` that waits for such a command failed at 120 s too, and that run exited with 1. No script test starts a process synchronously, so the limit can end each of them.
- **No false failure from the new forms.** The killed `wait` saves the third answer before its fourth call of `gh`, and `coordinator.sh` and `next-id.sh` replace their shell with `node`, so the signal reaches the process under test.
- **Every script test** passed in the slot: 538 of 538 in 141 s.
- **`verify`:** run 53091221201 passed on the reviewed head.

## Findings

### Local id `reviewer-1`, tier B, blocking: "should wait until a cleared session is idle" passes when the script ignores the status

- **Current behavior.** The test gives the command 20 s in place of 2 s. `coordinator-sessions.ts` derives the time for which a session must stay idle from that value, as a tenth of it, so that time grew from 0.2 s to 2 s. The session of the test becomes idle after about 0.4 s. A script that waits 2 s without reading the status therefore finds the session idle at the end, and the test passes.
- **Evidence.** In `untilIdle`, the condition `typeof session !== 'string' && session.status === 'idle'` was reduced to `typeof session !== 'string'`. The three tests of a cleared session were then run on each tree:

  | Tree              | This test fails | Any of the three fails |
  | ----------------- | --------------- | ---------------------- |
  | `main`            | 6 of 6          | 6 of 6                 |
  | The reviewed head | 0 of 7          | 1 of 7                 |

  The one failure was in "should call a cleared session ready only when every reading for a time is idle". Its session changes its status with each reading, so the result depends on whether the last reading is an idle one.

- **Why it is a problem.** With this defect, `prepare` refuses a session that needs more than 2 s after `/clear`, where the script allows 20 s. The suite caught that before this unit and now passes. No required property of #9 fails. The finding blocks because the unit causes the loss, in a test that it changes.
- **The record.** The README of the checks answers "Can the tests whose timing changed still fail?" with "Yes, each fails when its mechanism is removed". It has no reading for this test, and doesn't say so.
- **Required property.** The test fails when `prepare` doesn't wait for the status `idle`, and a slow machine alone still doesn't make it fail. The record says which of the changed tests have a reading.

## Limits that are not findings

- **Two limits in the scripts are shorter than 120 s, and tests can reach them on a slow enough machine:** the 20 s above, and the 60 s that `coordinator-github.ts` gives a call of `gh`. Neither was reached at a load of about 100. The README's _Limits_ names only the 120 s.
- **The length of the steady time has almost no witness, before or after this unit.** With `STEADY` at 1 ms, the three tests passed in 7 of 7 runs on the reviewed head and in 6 of 7 on `main`.
- **A command that never ends stays on the machine after the run,** as the README says. The two that the witness left were stopped by their PIDs.

## Mutations

**Repeated here,** each in a scratch copy of the reviewed head. They ran in Node alone, for the reason in _Scope_.

| Mutation | Result |
| --- | --- |
| The project `repo` has no `testTimeout`, under load | Both named tests fail |
| `coordinator.sh` runs `exec sleep` in place of `node` | Both named tests fail at 120 s |
| `untilIdle` returns the first busy reading | "should wait until a cleared session is idle" fails |
| `untilIdle` ignores the status | Survives in 6 of 7 runs: `reviewer-1` |
| `untilIdle` returns at the first idle reading | "should call a cleared session ready only when…" fails |
| A busy reading doesn't reset `idleSince` | The same test fails |
| `STEADY` is 1 ms | Survives in 7 of 7 runs, as in 6 of 7 on `main` |
| `wait` doesn't save an answer without an event | "should report what a killed wait has seen…" fails |
| The holder of the lock outlives its run | "should not keep the next run waiting…" fails at 120 s |

**Read from the author's record alone:** none.

## Recheck

**Verdict: accepted, with no finding open,** at `70f7b1fd3db46e1a52ccf648cb09045106494887`, against #9 revision 2. `reviewer-1` is closed by the test and by the record.

**Covered:** the diff `15c7c98..70f7b1f`, the two tests that it touches, the README of the checks, and both properties of #9 on the repaired tree. **Not covered:** the defects of the killed `wait` and of the lock's holder, whose tests and scripts didn't change after the first proof, and property 1's ten runs in a row, which are read from `load.txt`.

### `reviewer-1`

- **The test fails when the script ignores the status:** in 11 of 11 runs, 5 of them at a load of 101 to 113. Without the defect it passes in 11 of 11, 5 of them at a load of 96 to 113.
- **Why the result doesn't depend on the speed.** The stub of `tmux` counts the readings, and the session becomes idle at the seventh. The time for which a session must stay idle is four pauses, so a script that ignores the status ends before that reading. A slower machine only makes it end at an earlier one.
- **The time that is left.** The test can fail without a defect only when the first six readings take longer than 20 s. At a load of about 100 the whole test took 11.3 s at most. The README's _Limits_ now names this limit.
- **The other test still fails with its defects.** "should call a cleared session ready only when every reading for a time is idle" fails in 6 of 6 runs when the first idle reading is enough, and in 6 of 6 when a busy reading doesn't start the time again. 2 of each 6 were at a load of about 100. Without a defect it passes at both loads.
- **The record is right.** The README names four tests with a reading and the defect of each, and says that the other changed tests have none. Each of the four has its reading in `witnesses.txt`, `cleared-session.txt` or this review. The README says that the other test's two defects were put in again at `ba00b55`, and has no output of those runs. The runs here confirm the statement.

### The properties of #9

- **Property 1 holds.** At a load of 100 at the start and 103 at the end, on 12 cores, every script test passed in one run: 538 of 538 in 698 s, the slowest in 16.8 s. The two named tests passed in two more runs of two, in 22 s at most.
- **Property 2 holds.** With `coordinator.sh` running a command that never ends, the two named tests and "should wait until a cleared session is idle" failed at 120 s, and the run exited with 1 after 242 s.
- **`verify`:** [run 53182893333](https://github.com/ausginer/opastin/actions/runs/53182893333) passed on the reviewed head.

### Mutations of the recheck

Each ran in a scratch copy of the reviewed head, in Node alone, for the reason in _Scope_.

| Mutation | Result |
| --- | --- |
| `untilIdle` ignores the status | "should wait until a cleared session is idle" fails, 11 of 11 |
| `untilIdle` returns the first busy reading | The same test fails, 1 of 1 |
| `prepare` reads the session once and doesn't wait | The same test and "should call a cleared session ready only when…" fail, 1 of 1 |
| `untilIdle` returns at the first idle reading | "should call a cleared session ready only when…" fails, 6 of 6 |
| A busy reading doesn't reset `idleSince` | The same test fails, 6 of 6 |
| `coordinator.sh` runs `exec sleep` in place of `node` | Three tests fail at 120 s, 1 of 1 |

The processes that made the load and the three commands that the last mutation left were stopped by their PIDs.
