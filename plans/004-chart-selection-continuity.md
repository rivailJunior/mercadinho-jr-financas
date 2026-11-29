# 004 — Chart day-selection travels instead of teleporting

- **Status**: TODO
- **Commit**: f936c21
- **Severity**: MEDIUM
- **Category**: Missed opportunities / spatial consistency
- **Estimated scope**: 1 file + globals.css

## Problem

`src/components/movement-chart.tsx` renders a selected-day indicator (dashed
guide line + two value dots) positioned from `selEntrada`/`selSaida`. Tapping
a different day — via the invisible hit rects (`:258-274`) or the day-label
buttons (`:295-306`) — re-renders the indicator at the new coordinates with
no transition: the dashed line and dots jump discontinuously while the header
values change at the same instant.

Current code — `src/components/movement-chart.tsx:176-184`:

```tsx
          {/* Selected day guide */}
          <line
            x1={selEntrada.x}
            y1={0}
            x2={selEntrada.x}
            y2={SVG_HEIGHT}
            stroke="#e2e8f0"
            strokeDasharray="3 3"
            strokeWidth="1.5"
          />
```

And the dots at `:214-220` / `:236-242`, e.g.:

```tsx
          <circle
            cx={selEntrada.x}
            cy={selEntrada.y}
            r="6"
            className="fill-white stroke-indigo-600 stroke-3"
          />
```

## Target

The indicator *travels* along the axis to the newly selected day. SVG geometry
attributes (`cx`, `cy`, `x1`, `x2`) are CSS properties in all modern engines,
so a CSS transition animates them with zero restructuring — no `<g>` wrapper,
no transform bookkeeping. 180ms keeps it snappy; this is interactive
state-change motion, not decoration.

Exact values — append to the bottom of `src/app/globals.css` (outside
`@theme`):

```css
.chart-selection {
  transition:
    cx 180ms cubic-bezier(0.23, 1, 0.32, 1),
    cy 180ms cubic-bezier(0.23, 1, 0.32, 1),
    x1 180ms cubic-bezier(0.23, 1, 0.32, 1),
    x2 180ms cubic-bezier(0.23, 1, 0.32, 1);
}

@media (prefers-reduced-motion: reduce) {
  .chart-selection {
    transition: none;
  }
}
```

## Repo conventions to follow

- Plain CSS at the bottom of `src/app/globals.css` matches the existing
  `.tabular-nums` helper at `src/app/globals.css:53-55` — same pattern: a
  semantic class name applied via `className` inside the SVG.
- The header values (`Entrada:`/`Saída:`/`Objetivo:` at `:141-153`) change
  instantly and stay that way — they are data, not chrome. Do not animate
  them.

## Steps

1. Append the `.chart-selection` rule and its reduced-motion override to the
   bottom of `src/app/globals.css`.
2. `src/components/movement-chart.tsx`: add `className="chart-selection"` to
   these five elements:
   - the selected-day guide `<line>` at ~`:176`
   - both entrada `<circle>`s at ~`:214` and `:220` (the `r="6"` ring and the
     `r="2.5"` fill — keep their existing Tailwind classes, just add the new
     class)
   - both saída `<circle>`s at ~`:236` and `:242`
3. Nothing else changes: the hit rects, day buttons, `useState` logic, and
   `selectedDay` derivation are untouched.

## Boundaries

- Do NOT restructure the SVG (no `<g>` wrappers, no transform math) — the
  geometry-property transition is the whole point.
- Do NOT animate the area/line paths (`:187-198`) — drawing the data in is
  decoration on functional content.
- Do NOT animate the header numbers or the day-label color change.
- If the code differs from the excerpts (drift since f936c21), STOP and
  report.

## Verification

- **Mechanical**: `npm run typecheck` and `npm run lint` clean.
- **Feel check** (`npm run dev`, home tab — both charts use this component):
  - Tap a day label under "Como foi sua semana": the dashed guide and both
    dots glide to that day in ~180ms instead of jumping.
  - Tap rapidly between two far-apart days: the indicator reverses mid-flight
    smoothly — no pop, no restart-from-zero.
  - Tap the same day twice: nothing moves.
  - `prefers-reduced-motion: reduce`: selection jumps instantly (information
    preserved, motion removed).
- **Done when**: the selection indicator interpolates between days; the two
  charts (`WeeklyChart`, `YearlyChart`) both behave identically since they
  share `MovementChart`.
