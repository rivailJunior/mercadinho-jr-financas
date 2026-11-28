# 003 — Popover and dropdown grow from their triggers

- **Status**: TODO
- **Commit**: f936c21
- **Severity**: MEDIUM
- **Category**: Physicality & origin
- **Estimated scope**: 2 files + globals.css

## Problem

Two trigger-anchored surfaces appear instantly below their buttons with no
spatial connection — the eye has to locate them fresh each time.

`src/components/calendar-popup.tsx:49-52` — current:

```tsx
      <dialog
        open
        aria-label="Selecionar data"
        className="absolute inset-x-0 top-full z-50 m-0 mt-2 flex w-auto flex-col gap-2 rounded-2xl border border-slate-100 bg-white p-3 shadow-xl"
      >
```

`src/components/select-field.tsx:125-132` — current:

```tsx
      {open && (
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          tabIndex={-1}
          aria-label={ariaLabel}
          className="absolute inset-x-0 top-full z-50 mt-1.5 max-h-60 overflow-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-soft"
        >
```

## Target

Both surfaces enter by scaling from `0.96` + fading, anchored to their trigger
edge (`transform-origin: top center` — they open downward). Entry only: on
close they unmount instantly, which is correct — selection/outside-click
should feel immediate. Keep it ≤200ms so the SelectField's keyboard-open path
(Enter/Arrows at `select-field.tsx:77-99`) never feels delayed.

Exact values — add inside `@theme` in `src/app/globals.css`:

```css
--animate-popover-in: popover-in 0.18s cubic-bezier(0.23, 1, 0.32, 1);

@keyframes popover-in {
  from {
    transform: scale(0.96) translateY(-4px);
    opacity: 0;
  }
}
```

(`to` omitted — animates to the element's natural transform/opacity.)

Reduced motion — keep the fade, drop the movement:

```css
@media (prefers-reduced-motion: reduce) {
  @keyframes popover-in {
    from {
      opacity: 0;
    }
  }
}
```

## Repo conventions to follow

- Animation tokens/keyframes live inside `@theme` in `src/app/globals.css`
  next to `--animate-toast-in` (`src/app/globals.css:20-37`). `--animate-*`
  becomes the `animate-*` utility automatically.
- `origin-top` is the Tailwind utility for `transform-origin: top` — use it,
  not an inline style.

## Steps

1. Add the `--animate-popover-in` token and `@keyframes popover-in` inside
   `@theme` in `src/app/globals.css`. Append the reduced-motion override at
   the bottom of the file (merge into the existing reduced-motion block if
   plan 001/002 already created one — one `@media` block may hold several
   `@keyframes` redefinitions).
2. `src/components/calendar-popup.tsx`: on the `<dialog>` class list, add
   `origin-top animate-popover-in`.
3. `src/components/select-field.tsx`: on the `<ul>` class list, add
   `origin-top animate-popover-in`.
4. No exit animation: both unmount on close and that stays as-is. Do not add
   mounted-during-exit machinery here — instant close on selection is the
   correct feel.

## Boundaries

- Do NOT add an exit animation (see step 4).
- Do NOT change positioning (`top-full`, `mt-2`, `mt-1.5`), z-index, or the
  Escape/outside-click close handlers.
- Do NOT animate `transform-origin` — it is a static property on the element.
- `SelectField` opens via keyboard — do NOT exceed 200ms total.
- If the code differs from the excerpts (drift since f936c21), STOP and
  report.

## Verification

- **Mechanical**: `npm run typecheck` and `npm run lint` clean.
- **Feel check** (`npm run dev`):
  - `/relatorio` → tap the month label: the calendar pops from the trigger,
    growing downward — not appearing centered and not fading from nowhere.
  - `/financas` → Registrar → any "Escolha…" select: the listbox grows from
    the field's bottom edge in ~180ms.
  - Keyboard path: focus the select, press Enter/ArrowDown — the listbox
    still feels instant, never laggy.
  - At 10% playback: the scale origin is visibly the top edge, not center.
  - `prefers-reduced-motion: reduce`: a 100–180ms fade remains; no scale or
    translate.
- **Done when**: both surfaces visibly emerge from their trigger edge;
  closing is instant; nothing else changed.
