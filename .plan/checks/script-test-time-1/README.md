# Witnesses of #9

2027-01-01, at `c06a9c3`, against `main` at `4dcaf5c`. `cleared-session.txt` and the last part of `witnesses.txt` were read at `ba00b55`, which changes one test and moves the `tmux` stub of another into a helper. The two defects of that other test were put in again there, and it still fails with each. Vitest 5.1.0, 12 cores. Other sessions worked on the machine, and gave it a load average of about 57 by themselves.

| File | Question | Result |
| --- | --- | --- |
| `load.ts`, `load.txt` | Property 1: do the two tests pass at a load average of about 100? | With the repair, ten runs of ten pass. On `main`, ten of ten fail, with both tests. The load was 93 to 115 at the start and the end of these runs. Every script test of the repaired tree, 538, then passed in one run at a load of 99 to 102 |
| `witnesses.txt`, the first part | Property 2: with a command that never ends, does the test fail, and does the run end? | Both tests fail at the limit of 120 s, and the run exits with 1 after 248 s |
| `witnesses.txt`, the other parts, and `cleared-session.txt` | Can the tests whose timing changed still fail? | The four tests that had a shorter time of their own can, as [the table below](#which-changed-tests-have-a-reading) says. The other changed tests have no reading |
| `cleared-session.ts`, `cleared-session.txt` | Does "should wait until a cleared session is idle" fail when the script ignores the status, and only then? | Yes. With that defect it fails in ten runs of ten without an added load, and in ten of ten at a load of 92 to 120. Without the defect it passes in ten of ten and ten of ten |

At `ba00b55`, every script test, 538, passed in one run without an added load.

`load.ts` and `cleared-session.ts` run with `node` and take the two trees as arguments. For the witnesses, a scratch worktree had one change at a time:

| Part | The change |
| --- | --- |
| The command under test never ends | `coordinator.sh` runs `exec sleep 987654` in place of `node` |
| A cleared session is ready at its first idle reading | `untilIdle` returns without the check of `STEADY` |
| A busy reading does not start the time again | `untilIdle` doesn't reset `idleSince` |
| A cleared session is refused at its first busy reading | `untilIdle` returns a busy reading without the check of `end` |
| `cleared-session.txt`, the defective tree | `untilIdle` doesn't check that the status is `idle` |
| A wait does not save an answer without an event | `wait` never calls `writeState` for an answer without an event |
| The holder of the lock outlives its run | `lock.ts` runs `exec sleep 987654` in place of `exec cat` |

## Which changed tests have a reading

| Test | The defect that it fails with |
| --- | --- |
| "should wait until a cleared session is idle" | The script ignores the status, or refuses at the first busy reading |
| "should call a cleared session ready only when every reading for a time is idle" | The first idle reading is enough, or a busy reading doesn't start the time again |
| "should report what a killed wait has seen, and a conflict that came back" | `wait` doesn't save an answer without an event |
| "should not keep the next run waiting after a run dies while it holds the lock" | The holder of the lock outlives its run |

**The other changed tests only got a longer limit, and have no reading of their own:** "should lose no edit of 20 calls at the same time", and the other tests that wait for a number of calls of `gh`.

## What the repair does

- **One limit for all script tests.** The project `repo` gives each test and each hook 120 s, and no test has a limit of its own. Vitest's defaults were 5 s and 10 s, and three tests had 15 to 30 s.
- **No short time in a test that a slow machine can miss.** The wait for a number of calls of `gh`, which several tests share, and the wait for the lock had 10 s, and now have the test's limit. Four tests had a shorter time:
  - The killed `wait` was killed after 1.5 s, whether or not it had made its fourth call. The test now waits for that call.
  - The run after a dead holder of the lock had 3 s. It now has the test's limit, and the dead run's hold is longer than that.
  - The cleared session that is never idle for long enough changed its status by `sleep`. It now changes with each reading.
  - The cleared session that becomes idle did so after 0.4 s, and had 2 s for it. It now becomes idle at the seventh reading, and has 20 s. A script that ignores the status returns by the sixth reading, because the time for which a session must stay idle is four pauses between readings. The test takes about 4 s longer than on `main`.

## Limits

- A command that never ends stays on the machine after the run, as on `main`: Vitest ends its worker and not the worker's child processes. The finding doesn't ask for more.
- "should wait until a cleared session is idle" fails when the first six readings take longer than 20 s. Their pauses take 2.5 s of it. At a load of 92 to 120, the whole test took 10.4 s at most.
- 120 s is a fixed number, so a machine that is slow enough can still reach it. At a load of about 100, the slowest run of the two tests took 42 s for both, with Vitest's start.
