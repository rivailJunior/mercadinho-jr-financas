# 007 — Reserve progress bars fill instead of snapping

- **Status**: TODO
- **Commit**: f936c21
- **Severity**: LOW
- **Category**: Missed opportunities / state indication
- **Estimated scope**: 1 file + globals.css

## Problem

Envelope/reserve progress bars on `/financas` render at their final width
instantly — the "how full is this envelope" signal, which is the entire
point of the element, gets no motion. The width is also driven by a layout
property (`style={{ width }}`).

`src/components/financial-dashboard.tsx:177-184` — current:

```tsx
                {progresso != null && (
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-500"
                      style={{ width: `${progresso * 100}%` }}
                    />
                  </div>
                )}
```

## Target

The fill grows from empty to its value on mount (600ms — progress bars are
an established place where a slower settle reads as "fill", not lag), and
transitions smoothly if the value later changes after an aporte. Drive it
with `transform: scaleX()` (composited) not `width` (layout): the bar's
natural width is 100% of the track and `scaleX(progresso)` expresses the
fraction.

Two mechanisms, both needed:

- **Mount fill**: a keyframe animating `from { transform: scaleX(0) }` — no
  `to`, so it lands on the element's inline transform.
- **Updates**: a `transition` on `transform` so post-aporte changes ease
  rather than jump.

Exact values — add inside `@theme` in `src/app/globals.css`:

```css
--animate-progress-fill: progress-fill 0.6s cubic-bezier(0.23, 1, 0.32, 1);

@keyframes progress-fill {
  from {
    transform: scaleX(0);
  }
}
```

And the transition helper — append at the bottom of `globals.css` with the
reduced-motion handling:

```css
.progress-fill {
  transform-origin: left;
  transition: transform 0.6s cubic-bezier(0.23, 1, 0.32, 1);
}

@media (prefers-reduced-motion: reduce) {
  .progress-fill {
    animation: none;
    transition: none;
  }
}
```

## Repo conventions to follow

- The `.tabular-nums` helper at `src/app/globals.css:53-55` is the exemplar
  for a semantic utility class applied via `className`.
- Inline `style` for dynamic numeric values already exists here
  (`width: ${progresso * 100}%`) — keep that pattern, just change the
  property to `transform: scaleX(${progresso})`.

## Steps

1. Add `--animate-progress-fill` + `@keyframes progress-fill` inside `@theme`
   in `src/app/globals.css`. Append `.progress-fill` and its reduced-motion
   block at the bottom of the file.
2. `src/components/financial-dashboard.tsx`: change the inner bar div to:
   ```tsx
   <div
     className="progress-fill h-full w-full rounded-full bg-indigo-500 animate-progress-fill"
     style={{ transform: `scaleX(${progresso})` }}
   />
   ```
   (`w-full` replaces the width percentage; `transform-origin: left` comes
   from `.progress-fill`.)
3. Nothing else changes — the track div keeps `overflow-hidden` so the
   scaled fill clips correctly.

## Boundaries

- Do NOT animate `width` or any layout property — `scaleX` is required.
- Do NOT add stagger between multiple envelopes — one entrance per element
  is fine, but sequential staggering reads as loading delay.
- Do NOT touch the "Atingido do mês" percentage card — that's plan 006's
  pulse if anything; out of scope here.
- If the code differs from the excerpt (drift since f936c21), STOP and
  report.

## Verification

- **Mechanical**: `npm run typecheck` and `npm run lint` clean.
- **Feel check** (`npm run dev`):
  - Load `/financas` with at least one reserva having a `metaEfetiva`: each
    bar sweeps from empty to its value in ~600ms, settling with no overshoot.
  - Registrar → aporte to that reserva → after refresh the bar eases to the
    new level (transition, not a fresh 0→n sweep is acceptable either way —
    a remount re-filling from zero is also correct since data reloads).
  - At 10% playback: fill grows strictly left-to-right from `x=0`; the
    rounded end is clipped by the track's `overflow-hidden`.
  - `prefers-reduced-motion: reduce`: bars render at final width instantly.
- **Done when**: the fill communicates "how full" with motion; no layout
  properties are animated.
