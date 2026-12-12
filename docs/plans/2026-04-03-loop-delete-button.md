# Loop Delete Button — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add a delete button to the Loop Control Center dashboard that permanently removes a loop and ensures it never runs again — across all layers (DB, in-session CronCreate, sync-loops).

**Architecture:** The delete already works at the API layer (`DELETE /api/loops/[id]` with cascade to runs). We need: (1) a UI delete button with confirmation, (2) hardened pre-flight handling in the sync-loops skill so in-session CronCreate tasks gracefully die when their loop is deleted (404).

**Tech Stack:** Next.js 15, React 19, Tailwind CSS v4, Drizzle ORM, Neon PostgreSQL

---

## Corner Cases & Design Decisions

### What happens at each layer when a loop is deleted?

| Layer | Current behavior | After this plan |
|-------|-----------------|-----------------|
| **DB (loops table)** | `DELETE` cascade removes loop + all `loop_runs` | No change needed — already correct |
| **Dashboard UI** | No delete button exists | Trash button + confirmation modal |
| **In-session CronCreate** | Task keeps firing; pre-flight gets 404 but prompt only handles `enabled: false` — undefined behavior on 404 | Pre-flight template updated: 404 = skip silently, don't report (endpoint gone too) |
| **Next `/sync-loops`** | Step 3 clears all `[LCC]` tasks, Step 4 only recreates enabled loops from DB — deleted loop won't be recreated | No change needed — already correct |
| **Local prompt files** | Files like `Soel/loop-prompt.md` remain on disk | Not auto-deleted (they're git-tracked reference copies, not runtime). Confirmation dialog mentions this. |

### Key design choices:
1. **Single-click trash icon → confirmation modal → delete.** Not inline confirm (too easy to fat-finger), not double-step (too annoying).
2. **Modal shows loop name, project, run count** so user knows exactly what they're deleting.
3. **No undo.** DB cascade is immediate. This matches user's "gone, bye-bye" intent.
4. **Pre-flight 404 = silent stop.** No error reporting (the runs endpoint is also gone). The CronCreate task becomes a no-op until next sync clears it.

---

## Phase 1: Backend Pre-flight Hardening (sync-loops skill)

### Task 1: Update sync-loops wrapped prompt template to handle 404

**Files:**
- Modify: `C:\Users\Kasutaja\.claude\skills\sync-loops\SKILL.md` (lines 153-182, the wrapped prompt template)

**Step 1: Edit the pre-flight section of the wrapped prompt template**

In the `### The Wrapped Prompt Template` section, replace the current pre-flight block:

```
## Pre-flight: Check if still enabled
Before doing anything else, check if this loop is still enabled in the dashboard.
Run: curl -s -H "Authorization: Bearer {API_KEY}" https://loop-control-center.vercel.app/api/loops/{loop.id}
Parse the JSON response. If the loop's "enabled" field is false, skip this run entirely.
Report a "skipped" status and stop:
  curl -s -X POST -H "Authorization: Bearer {API_KEY}" -H "Content-Type: application/json" \
    https://loop-control-center.vercel.app/api/loops/{loop.id}/runs \
    -d '{{"status":"skipped","summary":"Loop disabled in dashboard"}}'
```

With:

```
## Pre-flight: Check if still enabled
Before doing anything else, check if this loop is still enabled in the dashboard.
Run: curl -s -w "\n%{{http_code}}" -H "Authorization: Bearer {API_KEY}" https://loop-control-center.vercel.app/api/loops/{loop.id}
Check the HTTP status code:
- If 404: The loop has been deleted. Stop immediately — do not report, do not execute. Just exit.
- If the response JSON shows "enabled" is false: skip this run. Report "skipped":
  curl -s -X POST -H "Authorization: Bearer {API_KEY}" -H "Content-Type: application/json" \
    https://loop-control-center.vercel.app/api/loops/{loop.id}/runs \
    -d '{{"status":"skipped","summary":"Loop disabled in dashboard"}}'
- If enabled is true: proceed with the task below.
```

**Step 2: Commit**

```bash
cd C:\Users\Kasutaja\.claude\skills\sync-loops
git add SKILL.md
git commit -m "fix: handle 404 in loop pre-flight check (deleted loops)"
```

Note: This is a skill file outside the LCC repo — commit in its own repo context if git-tracked, otherwise just save.

---

## Phase 2: Frontend Delete UI

### Task 2: Add `deleteLoop` function to dashboard

**Files:**
- Modify: `C:\Users\Kasutaja\Claude_Projects\loop-control-center\src\app\page.tsx`

**Step 1: Add state for delete confirmation modal**

After the existing state declarations (line ~222-223), add:

```typescript
const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string; projectName: string; runCount: number } | null>(null);
const [deleting, setDeleting] = useState(false);
```

**Step 2: Add `deleteLoop` async function**

After the `syncGitHub` function (line ~251), add:

```typescript
async function deleteLoop(loopId: string) {
  setDeleting(true);
  await fetch(`/api/loops/${loopId}`, { method: "DELETE" });
  setDeleteTarget(null);
  setDeleting(false);
  fetchData();
}
```

**Step 3: Commit**

```bash
cd C:\Users\Kasutaja\Claude_Projects\loop-control-center
git add src/app/page.tsx
git commit -m "feat: add deleteLoop state and handler"
```

### Task 3: Add delete confirmation modal component

**Files:**
- Modify: `C:\Users\Kasutaja\Claude_Projects\loop-control-center\src\app\page.tsx`

**Step 1: Add the modal JSX**

Right before the closing `</div>` of the outermost container (the `min-h-screen` div, just before line 554), add the confirmation modal:

```tsx
{/* Delete confirmation modal */}
{deleteTarget && (
  <div className="fixed inset-0 z-50 flex items-center justify-center">
    <div
      className="absolute inset-0 bg-fjord-950/40"
      onClick={() => !deleting && setDeleteTarget(null)}
    />
    <div className="relative bg-white rounded-lg border border-border w-full max-w-sm mx-4" style={{ boxShadow: 'var(--shadow-modal)' }}>
      <div className="px-5 py-4">
        <h3 className="text-sm font-semibold text-fjord-950">Delete loop?</h3>
        <p className="text-xs text-muted mt-2 leading-relaxed">
          <span className="font-medium text-fjord-700">{deleteTarget.name}</span>
          {" "}from <span className="font-medium text-fjord-700">{deleteTarget.projectName}</span> will
          be permanently deleted along with {deleteTarget.runCount === 1 ? "1 run" : `${deleteTarget.runCount} runs`} of history.
        </p>
        <p className="text-[11px] text-muted mt-2">
          Active scheduled tasks will stop on their next cycle. This cannot be undone.
        </p>
      </div>
      <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border">
        <button
          onClick={() => setDeleteTarget(null)}
          disabled={deleting}
          className="px-3 py-1.5 text-xs font-medium text-fjord-700 bg-white border border-fjord-200 rounded-lg hover:bg-fjord-50 disabled:opacity-50 transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={() => deleteLoop(deleteTarget.id)}
          disabled={deleting}
          className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
        >
          {deleting ? "Deleting..." : "Delete"}
        </button>
      </div>
    </div>
  </div>
)}
```

**Step 2: Commit**

```bash
git add src/app/page.tsx
git commit -m "feat: add delete confirmation modal"
```

### Task 4: Add trash icon button to each loop card

**Files:**
- Modify: `C:\Users\Kasutaja\Claude_Projects\loop-control-center\src\app\page.tsx`

**Step 1: Add trash button next to the toggle switch**

In the loop card's Row 1 (the `flex items-center justify-between` div at ~line 364), modify the right side to include a trash button before the toggle:

Replace the toggle button section (the right side of Row 1, starting from the `<button onClick={() => toggleLoop(...)`) with:

```tsx
<div className="flex items-center gap-2 shrink-0">
  <button
    onClick={() => setDeleteTarget({
      id: loop.id,
      name: loop.name,
      projectName: project.name,
      runCount: loop.runCounts.total,
    })}
    className="p-1 text-fjord-300 hover:text-red-500 transition-colors"
    title="Delete loop"
  >
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
  </button>
  <button
    onClick={() => toggleLoop(loop.id, !loop.enabled)}
    className={`relative w-10 h-5 rounded-full transition-colors ${
      loop.enabled ? "bg-emerald-500" : "bg-gray-300"
    }`}
  >
    <span
      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform shadow-sm ${
        loop.enabled ? "left-5" : "left-0.5"
      }`}
    />
  </button>
</div>
```

**Step 2: Commit**

```bash
git add src/app/page.tsx
git commit -m "feat: add trash icon button to loop cards"
```

---

## Phase 3: Verification & Deploy

### Task 5: Local dev verification

**Step 1: Start dev server**

```bash
cd C:\Users\Kasutaja\Claude_Projects\loop-control-center
npm run dev
```

**Step 2: Verify in browser**

Open `http://localhost:3000` and check:
- [ ] Each loop card shows a trash icon (subtle, left of toggle)
- [ ] Clicking trash opens confirmation modal with correct loop name, project, run count
- [ ] Cancel closes modal, no side effects
- [ ] Delete button calls API, modal closes, dashboard refreshes, loop is gone
- [ ] Toggle still works as before
- [ ] Modal backdrop click closes modal

### Task 6: Push to production

**Step 1: Push to master (auto-deploys to Vercel)**

```bash
git push origin master
```

**Step 2: Verify on production**

Open `https://loop-control-center.vercel.app` and verify:
- [ ] Delete button appears on all loop cards
- [ ] Deleting a loop removes it from the dashboard
- [ ] Run history for deleted loop is also gone

### Task 7: Update sync-loops skill pre-flight template

**Step 1: Edit the SKILL.md file** (as described in Task 1)

**Step 2: Verify by reading back the file** to confirm the 404 handling is in the pre-flight section.

---

## Summary of all changes

| File | Change |
|------|--------|
| `src/app/page.tsx` | Add `deleteTarget` state, `deleteLoop` handler, trash icon button per loop, confirmation modal |
| `~/.claude/skills/sync-loops/SKILL.md` | Update wrapped prompt pre-flight to handle HTTP 404 = silently stop |

**Total: 2 files changed. No new files. No schema changes. No API changes (DELETE endpoint already exists).**
