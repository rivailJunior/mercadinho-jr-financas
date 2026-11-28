# 006 — Pulse the numbers that changed after a save

- **Status**: TODO
- **Commit**: f936c21
- **Severity**: LOW
- **Category**: Missed opportunities / feedback
- **Estimated scope**: 3 files (1 new component) + globals.css

## Problem

After "Salvar Vendas do Dia" / "Salvar Saída" succeeds, the daily summary
numbers update silently — the toast says it worked, but nothing shows *which*
numbers moved. Same after any `/financas` operation: account balances change
under the toast.

`src/components/summary-card-item.tsx:40-44` — current:

```tsx
    <div>
      <p className="tabular-nums text-lg font-black leading-none tracking-tight">
        {formatValue(value)}
      </p>
      <span className={`mt-1 block text-[11px] ${subtitleColor}`}>{subtitle}</span>
    </div>
```

`src/components/financial-dashboard.tsx:85-87` — the "Onde está o dinheiro"
balances render as plain spans:

```tsx
                <span className="tabular-nums font-bold text-slate-800">
                  {formatCents(c.saldoAtual)}
                </span>
```

## Target

When a displayed value *changes* (not on first mount), the number plays a
300ms scale pulse with a slight brightness lift — "this figure just moved".
First render must not pulse (the whole page would flash on load), so the
pulse is triggered by a small client component that skips the initial value.

New file `src/components/pulsing-value.tsx`:

```tsx
"use client";

import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";

interface PulsingValueProps {
  /** The raw numeric value — the pulse fires when this changes, not on mount. */
  value: number;
  className?: string;
  children: React.ReactNode;
}

export const PulsingValue = ({ value, className, children }: PulsingValueProps) => {
  const [pulseKey, setPulseKey] = useState(0);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setPulseKey((k) => k + 1);
  }, [value]);

  return (
    <p key={pulseKey} className={cn(className, pulseKey > 0 && "animate-value-pulse")}>
      {children}
    </p>
  );
};
```

(`key={pulseKey}` remounts the `<p>` so the keyframe replays; the class is
absent at `pulseKey === 0` so first render is still.)

Keyframes — add inside `@theme` in `src/app/globals.css`:

```css
--animate-value-pulse: value-pulse 0.3s cubic-bezier(0.23, 1, 0.32, 1);

@keyframes value-pulse {
  0% {
    transform: scale(1);
    filter: brightness(1);
  }
  40% {
    transform: scale(1.05);
    filter: brightness(1.15);
  }
  100% {
    transform: scale(1);
    filter: brightness(1);
  }
}
```

Reduced motion — the element pulses color instead of moving:

```css
@media (prefers-reduced-motion: reduce) {
  @keyframes value-pulse {
    40% {
      opacity: 0.6;
    }
  }
}
```

## Repo conventions to follow

- Named exports, `"use client"` only where hooks are used — matches
  `src/components/currency-input.tsx`.
- `cn` from `src/lib/utils` for class merging.
- `SummaryCardItem` itself stays a plain component — it renders
  `PulsingValue` as a child; no directive needed on it since it is imported
  by client and server parents alike (a client child is fine in both).

## Steps

1. Add the token, keyframes, and reduced-motion override to
   `src/app/globals.css` (merge `@media` blocks if earlier plans created one).
2. Create `src/components/pulsing-value.tsx` exactly as above.
3. `src/components/summary-card-item.tsx`: replace the `<p>` at `:41-43`
   with:
   ```tsx
   <PulsingValue
     value={value}
     className="tabular-nums text-lg font-black leading-none tracking-tight"
   >
     {formatValue(value)}
   </PulsingValue>
   ```
   Add the import. This upgrades every summary card at once: Resumo de Hoje
   (home), Resumo do Ano, Resumo do Mês, Posição Financeira.
4. `src/components/financial-dashboard.tsx`: in the "Onde está o dinheiro?"
   list (`:82-89`), replace the balance `<span>` with `PulsingValue`
   (`value={c.saldoAtual}`, same classes) — note `PulsingValue` renders a
   `<p>`, which is valid inside the `<li>` flex row. Do the same for the
   reserva amounts at `:167-175` (`value={r.valorAtual}`) and the fixed-bill
   `falta` at `:239-241` (`value={falta}`).
   If a `<p>` inside those `<li>`/`<span>` contexts breaks layout, set
   `PulsingValue` to render a `<span>` via an `as` prop — keep it simple:
   changing the rendered tag to `<span>` in pulsing-value.tsx is acceptable
   if any wrapping issue appears; the `<p>` works inside `<li>`.
5. Verify values still render identically on first load (no pulse, same
   layout).

## Boundaries

- Do NOT animate `subtitle`, labels, or icons — only the numeric value.
- Do NOT trigger on mount — `pulseKey > 0` gate is required.
- Do NOT convert `SummaryCardItem` or the dashboard to client components;
  `PulsingValue` is the only client piece.
- If the code differs from the excerpts (drift since f936c21), STOP and
  report.

## Verification

- **Mechanical**: `npm run typecheck` and `npm run lint` clean.
- **Feel check** (`npm run dev`):
  - Fresh load of `/` — NO pulse on any card (this is the #1 thing to
    check).
  - Save an entrada: after `router.refresh()`, "Entrou Bruto" and "Lucro do
    dia" pulse once, ~300ms, then rest. Numbers never reflow (`tabular-nums`
    is already there).
  - `/financas` → Registrar → make a transferência: the affected balances in
    "Onde está o dinheiro?" pulse after refresh.
  - At 10% playback: scale peaks at 1.05 — subtle, never cartoonish.
  - `prefers-reduced-motion: reduce`: a brief opacity dip instead of scale.
- **Done when**: changed values pulse once on update; initial page render is
  completely still.
