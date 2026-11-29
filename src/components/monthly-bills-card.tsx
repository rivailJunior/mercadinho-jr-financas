import { ConfirmPaidAmountButton } from "@/components/confirm-paid-amount-button";
import type { Compromisso } from "@/lib/finance";
import type { Pagamento } from "@/lib/finance/data";
import { formatCents } from "@/lib/money";
import { CalendarClock } from "lucide-react";

interface MonthlyBillsCardProps {
  contasFixas: Compromisso[];
  pagamentos: Pagamento[];
}

export const MonthlyBillsCard = ({ contasFixas, pagamentos }: MonthlyBillsCardProps) => {
  const pagoPorConta = new Map<string, number>();
  for (const p of pagamentos) {
    if (p.compromissoNome != null) {
      pagoPorConta.set(p.compromissoNome, (pagoPorConta.get(p.compromissoNome) ?? 0) + p.valor);
    }
  }
  const faltaDe = (c: Compromisso) =>
    Math.max(
      0,
      (c.valorEfetivo ?? c.valorPrevisto) - Math.max(c.valorPago, pagoPorConta.get(c.nome) ?? 0),
    );
  const totalAPagar = contasFixas.reduce((acc, c) => acc + faltaDe(c), 0);

  return (
    <section
      aria-labelledby="compromissos-title"
      className="rounded-3xl border border-slate-100 bg-white p-5 shadow-card-purple"
    >
      <div className="mb-3 flex items-center gap-3">
        <CalendarClock className="h-5 w-5" aria-hidden="true" />
        <div>
          <h3
            id="compromissos-title"
            className="text-sm font-extrabold leading-snug text-slate-800"
          >
            Contas Mensal
          </h3>
          <p className="text-xs text-slate-500">Cada conta tem seu dia de vencimento.</p>
        </div>
      </div>
      <ul className="space-y-3 border-t border-slate-100 pt-3">
        {contasFixas.length === 0 && (
          <li className="py-1 text-xs text-slate-500">Nenhuma conta fixa cadastrada.</li>
        )}
        {contasFixas.map((c) => {
          const total = c.valorEfetivo ?? c.valorPrevisto;
          const falta = faltaDe(c);
          const pagoEfetivo = Math.max(c.valorPago, pagoPorConta.get(c.nome) ?? 0);
          const pago = pagoPorConta.has(c.nome);
          return (
            <li key={c.id} className="text-xs">
              <div className="flex items-center justify-between py-0.5">
                <span className={`font-medium ${pago ? "text-emerald-600" : "text-slate-600"}`}>
                  {c.nome}
                </span>
                <span
                  className={`tabular-nums font-bold ${pago ? "text-emerald-600" : "text-slate-800"}`}
                >
                  {formatCents(falta)}
                </span>
              </div>
              <div
                className={`flex items-center justify-between font-normal ${pago ? "text-emerald-400" : "text-slate-400"}`}
              >
                {c.vencimento ? (
                  <span>
                    vence {c.vencimento.slice(8, 10)}/{c.vencimento.slice(5, 7)}
                  </span>
                ) : (
                  <span />
                )}
                <span className="tabular-nums">
                  {pagoEfetivo > 0 && `pago ${formatCents(pagoEfetivo)} · `}
                  {formatCents(Math.round(total / 30))}/dia
                </span>
              </div>
              {pago && falta > 0 && (
                <ConfirmPaidAmountButton
                  compromissoId={c.id}
                  nome={c.nome}
                  valorPago={pagoEfetivo}
                />
              )}
            </li>
          );
        })}
      </ul>
      {contasFixas.length > 0 && (
        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
          <span className="font-medium text-slate-500">Total a pagar</span>
          <span className="tabular-nums font-bold text-slate-800">{formatCents(totalAPagar)}</span>
        </div>
      )}
    </section>
  );
};
