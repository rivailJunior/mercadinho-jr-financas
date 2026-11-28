# 002 — Animate the two accordions instead of snapping

- **Status**: TODO
- **Commit**: f936c21
- **Severity**: MEDIUM
- **Category**: Missed opportunities / interruptibility
- **Estimated scope**: 2 files + globals.css

## Problem

Two collapsible sections snap open/closed instantly. Their chevrons already
rotate with `transition-transform`, so the affordance moves while the body
teleports — the mismatch is visible.

`src/components/financial-actions.tsx:167` — current:

```tsx
      {open && (
        <>
          <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1">
```

`src/components/operations-history-card.tsx:122` — current:

```tsx
      {open && (
        <>
          <div
            role="tablist"
            aria-label="Tipo de operação"
            className="mb-3 grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1"
```

Both sections keep their mounted content hidden behind a conditional render.

## Target

Expand/collapse via the `grid-template-rows: 0fr → 1fr` transition (no JS
measurement, CSS transition so it retargets mid-animation when spammed).
Height is the documented exception to "transform/opacity only" — this is the
standard accordion technique.

Exact values:

- Wrapper: `grid transition-[grid-template-rows,opacity] duration-[250ms] ease-out`
  with `open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"`.
- Inner child: `min-h-0 overflow-hidden` (required for the 0fr collapse).
- Content keeps its existing `mb-*`/`pt-*` spacing inside the inner div so
  padding doesn't fight the collapse.

Add the shared easing token to `src/app/globals.css` inside `@theme` (skip if
already present — plan 001 may have added it):

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);
```

Tailwind v4 maps `--ease-*` to `ease-*` utilities, so `ease-out` in the
class list above resolves to this curve.

Reduced motion — collapse becomes instant but the chevron still rotates:

```css
@media (prefers-reduced-motion: reduce) {
  .grid[class*="grid-rows-"] {
    transition-duration: 0.01ms;
  }
}
```

## Repo conventions to follow

- Conditional classes are merged with `cn` from `src/lib/utils` — used
  throughout both files.
- Do not introduce a third-party accordion library; the codebase hand-rolls
  these toggles (see `open` state at `financial-actions.tsx:46` and
  `operations-history-card.tsx:66`).

## Steps

1. Add `--ease-out: cubic-bezier(0.23, 1, 0.32, 1);` inside `@theme` in
   `src/app/globals.css` if absent. Append the reduced-motion block at the
   bottom of the file.
2. `src/components/financial-actions.tsx`: replace `{open && (<> ... </>)}`
   with:
   ```tsx
   <div
     className={cn(
       "grid transition-[grid-template-rows,opacity] duration-[250ms] ease-out",
       open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
     )}
   >
     <div className="min-h-0 overflow-hidden">
       {/* ...exact same children previously inside the fragment... */}
     </div>
   </div>
   ```
   The children are the `mb-4 grid grid-cols-3` action tabs, the
   `space-y-4` form block — everything between `{open && (` and its closing
   `)}`. Add `aria-hidden={!open}` to the wrapper.
3. `src/components/operations-history-card.tsx`: identical transformation on
   its `{open && (<> ... </>)}` block (the tablist + per-aba lists + delete
   confirm stays outside this block — only wrap what was inside `{open &&`).

   Note: the inline `{deleteTarget && <dialog>}` at the bottom of that file
   is NOT inside the accordion block — leave it untouched (plan 001 handles
   it).
4. Verify both sections still expand/collapse and all buttons inside remain
   clickable when open.

## Boundaries

- Do NOT animate the chevron differently — it already rotates correctly.
- Do NOT change `aria-expanded`, the tablist semantics, or any form logic.
- Do NOT use `transition-all` — the explicit property list above is required
  (`transition: all` animates off-GPU properties).
- If the code differs from the excerpts (drift since f936c21), STOP and
  report.

## Verification

- **Mechanical**: `npm run typecheck` and `npm run lint` clean.
- **Feel check** (`npm run dev`):
  - `/financas` → "Registrar": the section unrolls in ~250ms instead of
    snapping; "Fechar" rolls it back up.
  - `/financas` → "Histórico de Operações" → "Ver": same unroll.
  - Spam the toggle: the animation reverses mid-flight — it never restarts
    from zero or jumps (CSS transitions retarget; this is the point of the
    technique).
  - At 10% playback in the Animations panel: content fades in *with* the
    height, never before it.
  - `prefers-reduced-motion: reduce`: collapse is instant; chevron rotation
    still visible.
- **Done when**: both sections roll open/closed smoothly and remain fully
  interactive; no layout shift of siblings after the animation ends.
