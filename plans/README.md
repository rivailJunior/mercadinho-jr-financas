# Animation improvement plans

Self-contained implementation plans for `mercadinho-jr-financas`. Each plan
carries exact values, current-code excerpts, and a feel-check — executable by
any agent with zero prior context. Written against commit `f936c21`.

| # | Title | Severity | Status |
| --- | --- | --- | --- |
| 001 | Give the sheet and dialogs enter/exit motion | MEDIUM | DONE |
| 002 | Animate the two accordions instead of snapping | MEDIUM | TODO |
| 003 | Popover and dropdown grow from their triggers | MEDIUM | TODO |
| 004 | Chart day-selection travels instead of teleporting | MEDIUM | TODO |
| 005 | Tab and filter swaps get a fast mount fade | MEDIUM | TODO |
| 006 | Pulse the numbers that changed after a save | LOW | TODO |
| 007 | Reserve progress bars fill instead of snapping | LOW | TODO |

## Recommended execution order

1. **001** — highest leverage: the retroactive sheet is the most jarring
   teleport in the app, and it establishes the mounted-during-exit pattern
   (`useDelayedUnmount`) plus the shared `@media (prefers-reduced-motion)`
   block the other plans extend.
2. **002 → 005** — the "surfaces enter" family; order among them doesn't
   matter.
3. **006, 007** — polish layer; do last.

## Dependencies

- Every plan edits `src/app/globals.css` (tokens inside `@theme`, helpers and
  the reduced-motion block at the bottom). If plans are executed in parallel
  worktrees, expect a trivial merge conflict there — each plan's CSS block is
  additive and independent; union-merge them.
- 002 adds `--ease-out` if absent; if it lands after 001, the token may
  already exist — each plan says to skip if present.
- 006 introduces `PulsingValue`; nothing else depends on it.
- No plan depends on another's runtime behavior — any subset ships cleanly.

## Deliberately not planned

- `animate-ping` status dot (`cash-entry-card.tsx:105`) — an existing
  animation worth *reducing*, i.e. `review-animations` scope, not a plan here.
- Chart path draw-in, bottom-nav transitions, list-item exit on delete,
  currency-input digit motion, hold-to-confirm on deletes — rejected in the
  audit (functional data, high-frequency surface, or redundant friction).
