# The repository's record

The record of the repository itself, under the `repo` scope. A decision is a file in [`decisions/`](decisions/), and its number comes from `.scripts/next-id.sh repo:RD`. A finding is a GitHub issue, as [`findings.md`](../.agents/docs/findings.md) says.

To read a decision: `.scripts/entry.sh repo:RD-1`. To list them:

```sh
grep -h '^#### ' .plan/decisions/*.md | sort -V
```
