# 005 — Tab and filter swaps get a fast mount fade

- **Status**: TODO
- **Commit**: f936c21
- **Severity**: MEDIUM
- **Category**: Missed opportunities / preventing a jarring change
- **Estimated scope**: 5 files + globals.css

## Problem

Four places swap an entire panel of content with zero bridge when a tab or
filter changes:

`src/components/cash-entry-card.tsx:144` and `:191` — current:

```tsx
      {activeTab === "entrada" && (
        <div className="space-y-4">
```

```tsx
      {activeTab === "saida" && (
        <div className="space-y-4">
```

`src/components/financial-actions.tsx:190,220,234` — three conditional
fragments (`{acao === "transferencia" && (<>`, `"reserva"`, `"pagar"`).

`src/components/operations-history-card.tsx:151,193,220` — three conditional
branches (`{aba === "reservas" &&`, `"transferencias"`, `"pagamentos"`), each
rendering either `<EmptyTab>` or a `<ul>`.

`src/components/transactions-card.tsx:26-36` — the lançamento list re-renders
silently when the report filters change in `relatorio-screen.tsx` (`filter`
state, `diaSelecionado` prop).

## Target

The incoming panel plays a one-shot mount animation: `opacity 0` +
`translateY(6px)` → settled, 180ms. Keyframe animation is correct here —
each swap is a fresh mount triggered once per tap, not a rapidly-reversible
transition; mount keyframes are cheap and need no JS.

Exact values — add inside `@theme` in `src/app/globals.css`:

```css
--animate-panel-in: panel-in 0.18s cubic-bezier(0.23, 1, 0.32, 1);

@keyframes panel-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}
```

Reduced motion — keep a short fade, drop the rise:

```css
@media (prefers-reduced-motion: reduce) {
  @keyframes panel-in {
    from {
      opacity: 0;
    }
  }
}
```

## Repo conventions to follow

- Token + keyframes go inside `@theme` next to `--animate-toast-in`
  (`src/app/globals.css:20-37`); `--animate-*` becomes the `animate-panel-in`
  utility.
- Panels are plain `<div>`/`<ul>` wrappers — add the class, do not
  restructure contents.

## Steps

1. Add the token, keyframes, and reduced-motion override to
   `src/app/globals.css` (merge `@media` blocks if earlier plans created one).
2. `src/components/cash-entry-card.tsx`: add `animate-panel-in` to the class
   list of BOTH panel divs (`space-y-4` at `:145` and `:192`).
3. `src/components/financial-actions.tsx`: wrap each of the three conditional
   fragments in `<div className="space-y-4 animate-panel-in">…</div>`,
   keeping their contents verbatim. (The fragments currently sit inside the
   outer `space-y-4` div at `:189` — keep that wrapper; each wrapped
   conditional gets its own inner div. Since `space-y-4` already provides
   spacing, the inner div only needs `animate-panel-in`.)
4. `src/components/operations-history-card.tsx`: wrap each of the three
   `{aba === "…" && (...)}` branches in
   `<div className="animate-panel-in">…</div>` (the ternary choosing
   `<EmptyTab>` vs `<ul>` stays inside the wrapper).
5. `src/components/transactions-card.tsx` + `src/components/relatorio-screen.tsx`:
   - In `TransactionsCardProps`, add `listKey: string`.
   - On the inner `<div className="divide-y divide-slate-100">` add
     `key={listKey}` and `animate-panel-in` — remounting on filter change
     replays the animation.
   - In `relatorio-screen.tsx` pass
     `listKey={`${filter}-${diaSelecionado ?? ""}`}` to `<TransactionsCard>`.
     The card header must NOT remount — keep `key` on the inner div only.
6. `src/components/retroactive-entry-card.tsx`: apply the same
   `animate-panel-in` to the `{tipo === "entrada" && (` / `"saida"` blocks
   (`:213`, `:234`) — wrap each in a `<div className="space-y-4 animate-panel-in">`.

## Boundaries

- Do NOT animate the tab *buttons* — their `transition-all` color changes
  already handle that.
- Do NOT add exit animations — panels unmount on swap; a 180ms mount-in is
  the entire recipe. Exit machinery is out of scope.
- Do NOT change state logic, `aria-*` attributes, or list semantics.
- If the code differs from the excerpts (drift since f936c21), STOP and
  report.

## Verification

- **Mechanical**: `npm run typecheck` and `npm run lint` clean.
- **Feel check** (`npm run dev`):
  - Home → switch "Lançar Entrada (+)" ↔ "Lançar Saída (-)": the form body
    rises 6px and fades in — no hard teleport.
  - `/financas` → Registrar → switch Transferir/Reserva/Pagar conta: same
    soft swap.
  - `/financas` → Histórico → switch tabs: list swaps with the same motion.
  - `/relatorio` → switch Todos/Entradas/Saídas and pick a calendar day: the
    transaction list replays the fade; the card header stays put.
  - Rapidly alternate tabs: each swap is a fresh mount — brief flicker of
    replay is expected and correct at this frequency (2–4×/day).
  - `prefers-reduced-motion: reduce`: ~100ms fade only, no rise.
- **Done when**: all five swap points enter with the same motion recipe;
  headers and tab bars stay static.
