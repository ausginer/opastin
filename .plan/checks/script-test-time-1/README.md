# Witnesses of #9

2027-01-01, at `c06a9c3`, against `main` at `4dcaf5c`. Vitest 5.1.0, 12 cores. Other sessions worked on the machine, and gave it a load average of about 57 by themselves.

| File | Question | Result |
| --- | --- | --- |
| `load.ts`, `load.txt` | Property 1: do the two tests pass at a load average of about 100? | With the repair, ten runs of ten pass. On `main`, ten of ten fail, with both tests. The load was 93 to 115 at the start and the end of these runs. Every script test of the repaired tree, 538, then passed in one run at a load of 99 to 102 |
| `witnesses.txt`, the first part | Property 2: with a command that never ends, does the test fail, and does the run end? | Both tests fail at the limit of 120 s, and the run exits with 1 after 248 s |
| `witnesses.txt`, the other parts | Can the tests whose timing changed still fail? | Yes, each fails when its mechanism is removed |

`load.ts` runs with `node` and takes the two trees as arguments. For the witnesses, a scratch worktree at `c06a9c3` had one change at a time:

| Part | The change |
| --- | --- |
| The command under test never ends | `coordinator.sh` runs `exec sleep 987654` in place of `node` |
| A cleared session is ready at its first idle reading | `untilIdle` returns without the check of `STEADY` |
| A busy reading does not start the time again | `untilIdle` doesn't reset `idleSince` |
| A wait does not save an answer without an event | `wait` never calls `writeState` for an answer without an event |
| The holder of the lock outlives its run | `lock.ts` runs `exec sleep 987654` in place of `exec cat` |

## What the repair does

- **One limit for all script tests.** The project `repo` gives each test and each hook 120 s, and no test has a limit of its own. Vitest's defaults were 5 s and 10 s, and three tests had 15 to 30 s.
- **No short time in a test that a slow machine can miss.** The wait for a number of calls of `gh`, which several tests share, and the wait for the lock had 10 s, and now have the test's limit. Four tests had a shorter time:
  - The killed `wait` was killed after 1.5 s, whether or not it had made its fourth call. The test now waits for that call.
  - The run after a dead holder of the lock had 3 s. It now has the test's limit, and the dead run's hold is longer than that.
  - The cleared session that is never idle for long enough changed its status by `sleep`. It now changes with each reading.
  - The cleared session that becomes idle had 2 s for it. It now has 20 s, so the test takes about 2 s longer.

## Limits

- A command that never ends stays on the machine after the run, as on `main`: Vitest ends its worker and not the worker's child processes. The finding doesn't ask for more.
- 120 s is a fixed number, so a machine that is slow enough can still reach it. At a load of about 100, the slowest run of the two tests took 42 s for both, with Vitest's start.
