# GitHub Workflow Keep-Alive Loop — Design

> Created: 2026-04-14
> Status: Approved

## Problem

GitHub automatically disables scheduled workflows after 60 days of repository inactivity.
User receives email warnings from `noreply@github.com` with subject "workflow will be disabled".
Currently requires manual intervention to keep repos active.

## Solution

LCC loop that runs every 2 days, scans Gmail for GitHub workflow-disable warnings,
and pushes a keepalive file to affected repos.

## Configuration

| Field | Value |
|-------|-------|
| Name | GitHub Workflow Keep-Alive |
| Project | Personal |
| Interval | 48h (`0 9 */2 * *` — 9:00 UTC every 2nd day) |
| Gmail query | `from:noreply@github.com subject:"workflow will be disabled" -label:LCC-Processed` |
| Keepalive file | `.github/keepalive` (ISO timestamp) |
| Commit message | `chore: keep GitHub Actions alive` |

## Flow

1. **Search Gmail** via `gws gmail messages list` with query above
2. **Parse emails** — extract repo name (`keeltekool/{repo}`) from subject/body
3. **For each repo:**
   a. `gh api repos/{owner}/{repo}` → check `pushed_at`
   b. If pushed within 3 days → skip (already handled)
   c. If stale:
      - Shallow clone to temp dir (`git clone --depth 1`)
      - Write ISO timestamp to `.github/keepalive`
      - Commit: `chore: keep GitHub Actions alive`
      - Push
   d. If push succeeded → label email `LCC-Processed` via `gws gmail messages modify`
   e. If push failed → leave email unlabeled (retry next run)
4. **Report results** to LCC dashboard

## Deduplication (Bulletproof)

Two layers prevent double-processing:
- **Gmail label** `LCC-Processed` — processed emails excluded from search
- **Repo state check** — `pushed_at` within 3 days = skip

Label only applied AFTER successful push. If push fails, email stays unlabeled → next run retries.

## Error Handling

| Scenario | Action |
|----------|--------|
| Gmail search fails | Report error, stop |
| gh api fails for a repo | Log, continue to next |
| Push fails | Leave email unlabeled, retry next run |
| Email body can't be parsed | Log warning, skip |
| No warnings found | Report "0 warnings, all repos healthy" |

## Decisions

- **Reactive (Gmail-triggered)** over proactive scanning — user preference
- **Keepalive file** over empty commits — clear intent, visible in diffs
- **Every 2 days** — comfortable margin, GitHub warns ~7 days before disabling
- **gws CLI** for Gmail access — already authenticated globally
