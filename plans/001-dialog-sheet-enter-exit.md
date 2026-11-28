# 001 — Give the sheet and dialogs enter/exit motion

- **Status**: DONE
- **Commit**: f936c21
- **Severity**: MEDIUM
- **Category**: Missed opportunities / physicality
- **Estimated scope**: 4 files (1 new hook, 3 components, globals.css)

## Problem

All three overlay surfaces in the app mount and unmount instantly with no
bridge. The retroactive-entry bottom sheet is the most jarring: on mobile it
fills the screen edge-to-edge and just *appears*.

`src/components/retroactive-entry-card.tsx:72` — current:

```tsx
  if (!isOpen) return null;
```

```tsx
    <dialog
      open
      aria-labelledby="retroactive-title"
      className="fixed inset-0 z-30 m-0 flex h-full max-h-none w-full max-w-none items-end justify-center border-0 bg-slate-900/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
```

`src/components/delete-lancamento-modal.tsx:18` — current:

```tsx
  if (!lancamento) return null;

  return (
    <dialog
      open
      aria-labelledby="delete-lancamento-title"
      className="fixed inset-0 z-50 m-0 flex h-full max-h-none w-full max-w-none items-center justify-center border-0 bg-slate-900/50 p-4 backdrop-blur-sm"
```

`src/components/operations-history-card.tsx:253` — current:

```tsx
      {deleteTarget && (
        <dialog
          open
          aria-labelledby="desfazer-aporte-title"
          className="fixed inset-0 z-50 m-0 flex h-full max-h-none w-full max-w-none items-center justify-center border-0 bg-slate-900/50 p-4 backdrop-blur-sm"
```

## Target

The sheet slides up from the bottom edge while its backdrop fades in; on close
it slides back down. The two centered modals scale from `0.96` + `opacity 0`
(modals stay centered — `transform-origin: center` is correct here). Every
surface stays mounted until its exit animation finishes — same pattern as
`src/components/toast.tsx:21-33` (`leaving` state + `onAnimationEnd`).

Exact values — never approximate:

```css
/* add inside @theme in src/app/globals.css */
--animate-backdrop-in: backdrop-in 0.25s cubic-bezier(0.23, 1, 0.32, 1);
--animate-backdrop-out: backdrop-out 0.2s ease-in forwards;
--animate-sheet-in: sheet-in 0.35s cubic-bezier(0.32, 0.72, 0, 1);
--animate-sheet-out: sheet-out 0.25s ease-in forwards;
--animate-modal-in: modal-in 0.2s cubic-bezier(0.23, 1, 0.32, 1);
--animate-modal-out: modal-out 0.15s ease-in forwards;

/* the backdrop keyframes animate background-color to/from transparent so
   each dialog keeps its own bg-slate-900/50 or /60 class — no restructuring */
@keyframes backdrop-in { from { background-color: transparent; } }
@keyframes backdrop-out { to { background-color: transparent; } }
@keyframes sheet-in { from { transform: translateY(100%); } }
@keyframes sheet-out { to { transform: translateY(100%); } }
@keyframes modal-in {
  from { transform: scale(0.96); opacity: 0; }
}
@keyframes modal-out {
  to { transform: scale(0.96); opacity: 0; }
}
```

(Omitting `to`/`from` on the panel keyframes animates to the element's natural
computed style.)

Reduced motion — drop the slide/scale, keep the fade:

```css
/* append at the bottom of globals.css, outside @theme */
@media (prefers-reduced-motion: reduce) {
  @keyframes sheet-in { from { opacity: 0; } }
  @keyframes sheet-out { to { opacity: 0; } }
  @keyframes modal-in { from { opacity: 0; } }
  @keyframes modal-out { to { opacity: 0; } }
}
```

New hook `src/lib/use-delayed-unmount.ts`:

```ts
import { useEffect, useState } from "react";

/** Keeps a surface mounted while its exit animation plays. */
export const useDelayedUnmount = (open: boolean) => {
  const [mounted, setMounted] = useState(open);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      setLeaving(false);
    } else {
      setLeaving(true);
    }
  }, [open]);

  const finishExit = () => {
    setMounted(false);
    setLeaving(false);
  };

  return { mounted, leaving, finishExit };
};
```

## Repo conventions to follow

- Animation tokens and keyframes live inside `@theme` in `src/app/globals.css`
  (see the existing `--animate-toast-in` / `@keyframes toast-in` block at
  `src/app/globals.css:20-37`). Tailwind v4 turns `--animate-*` into
  `animate-*` utilities.
- The toast already implements mounted-until-exit:
  `src/components/toast.tsx:21-33` — imitate that structure.
- Utility files live in `src/lib/`; class merging uses `cn` from
  `src/lib/utils`.

## Steps

1. In `src/app/globals.css`, inside the existing `@theme { ... }` block (next
   to the toast tokens), add the six `--animate-*` tokens and six `@keyframes`
   listed under Target. Append the `prefers-reduced-motion` block at the bottom
   of the file, outside `@theme`.
2. Create `src/lib/use-delayed-unmount.ts` with the hook above.
3. `src/components/retroactive-entry-card.tsx`:
   - Import `useDelayedUnmount`.
   - Replace the early return with:
     ```tsx
     const { mounted, leaving, finishExit } = useDelayedUnmount(isOpen);
     ```
     (placed with the other hooks, before `handleConfirm`), then delete
     `if (!isOpen) return null;` and instead render `if (!mounted) return null;`
     just before the `return (` — keep the two `daysAgoISODate` constants
     above it.
   - On the `<dialog>`: add class `animate-backdrop-in` when not leaving,
     `animate-backdrop-out` when leaving (use `cn`).
   - On the inner panel `<div className="max-h-[90vh] ...">`: add
     `animate-sheet-in` / `animate-sheet-out` via `cn`, and
     `onAnimationEnd={leaving ? finishExit : undefined}`.
4. `src/components/delete-lancamento-modal.tsx`:
   - Add `"use client";` as the first line (it currently has none and now
     uses a hook).
   - `const open = lancamento != null;` then
     `const { mounted, leaving, finishExit } = useDelayedUnmount(open);` and
     `if (!mounted) return null;` replacing `if (!lancamento) return null;`.
   - `<dialog>` gets `animate-backdrop-in`/`animate-backdrop-out`; inner card
     `<div className="flex w-full max-w-xs ...">` gets
     `animate-modal-in`/`animate-modal-out` + `onAnimationEnd` as above.
   - Keep the early `if (!lancamento) return null;` guard for rendering the
     *content* (the JSX references `lancamento.descricao`/`valor`) — render the
     dialog shell from `mounted`, but guard the body text with
     `lancamento && (...)` or capture the fields in local vars before unmount.
     Simplest correct shape: keep rendering while `mounted`, and render the
     description paragraph only when `lancamento` is non-null.
5. `src/components/operations-history-card.tsx` (the inline undo dialog):
   - `const { mounted, leaving, finishExit } = useDelayedUnmount(deleteTarget != null);`
   - Change `{deleteTarget && (<dialog ...)}` to `{mounted && (<dialog ...)}`.
   - Same class additions as step 4 (backdrop + `animate-modal-*` on the
     `max-w-xs` card) + `onAnimationEnd`.
   - The body reads `deleteTarget.mov.valor` etc. — keep those guarded: wrap
     the inner content in `{deleteTarget && (...)}` inside the mounted dialog,
     or keep a `lastTarget` ref. The simplest safe form: render the shell from
     `mounted`, and inside it `{deleteTarget && <>...</>}`.
6. Verify no other files were touched.

## Boundaries

- Do NOT touch `toast.tsx`, `bottom-nav.tsx`, or any page file.
- Do NOT change the dialogs' markup structure, classes unrelated to the
  animation tokens, or the Escape/backdrop-click handlers.
- Do NOT add dependencies — this is pure CSS + one small hook.
- If the code you find differs from the excerpts above (drift since f936c21),
  STOP and report instead of improvising.

## Verification

- **Mechanical**: `npm run typecheck` and `npm run lint` pass clean.
- **Feel check** (`npm run dev`):
  - Home tab → "Lançar dia anterior": the sheet rises from the bottom edge in
    ~350ms and the dim fades in behind it. Close it (✕, backdrop tap, Escape)
    — it slides back down instead of vanishing.
  - `/relatorio` → trash icon on a lançamento: modal fades+scales in; cancel
    and it scales back out.
  - `/financas` → Histórico de Operações → Ver → trash icon: same modal
    behavior.
  - DevTools Animations panel at 10% speed: the sheet never scales — it only
    translates. Modals never translate — they only scale/fade.
  - Rendering panel → emulate `prefers-reduced-motion: reduce`: surfaces fade
    in/out but do not slide or scale.
- **Done when**: all three surfaces enter and exit with motion; closing never
  unmounts early (no mid-exit pop).
