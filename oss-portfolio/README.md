# OSS Portfolio Command Center (`yokelyaooooo`)

Central daily star-tracking, PR triage, and reflection ledger across 5 tracks (**学习 / 生活 / 办公 / 开发 / 科研**) aiming toward **10,000 combined organic GitHub stars**.

## Run Manually

```bash
node d:/DevFiles/app-dev/oss-portfolio/track-stars.mjs
```

- Uses **public unauthenticated GitHub REST API** (no PAT or secrets stored on disk).
- Writes daily history to `ledger.json` (up to 180 days).
- Writes daily Markdown briefings to `reports/YYYY-MM-DD.md` and `reports/LATEST.md`.

## Decision Rules

- **`FIX_CI`**: Failing CI → inspect and fix immediately.
- **`TRIAGE_COMMUNITY`**: Open PRs or issues → test, review, reply/merge.
- **`GROWING`**: Star gain since last snapshot → double down, ship next release & update launch threads.
- **`REFLECT_UPDATE`**: No growth for `>= 2` days → sharpen README hook, GIF, `npx` friction, or cut a feature update.
- **`PIVOT_OR_NEW`**: Stagnant `>= 7` days at `<= 2` stars → pivot positioning or launch a fresh tool in that track.
