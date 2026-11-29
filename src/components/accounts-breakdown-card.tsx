import type { PainelFinanceiro } from "@/lib/finance/data";
import { formatCents } from "@/lib/money";
import { Wallet } from "lucide-react";

interface AccountsBreakdownCardProps {
  contas: PainelFinanceiro["contas"];
}

export const AccountsBreakdownCard = ({ contas }: AccountsBreakdownCardProps) => {
  return (
    <section
      aria-labelledby="contas-title"
      className="rounded-3xl border border-slate-100 bg-white p-5 shadow-soft mb-6"
    >
      <div className="mb-3 flex items-center gap-3 ">
        <Wallet className="h-5 w-5" aria-hidden="true" />
        <h3 id="contas-title" className="text-sm font-extrabold leading-snug text-slate-800">
          Como está dividido?
        </h3>
      </div>
      <ul className="space-y-2.5 border-t border-slate-100 pt-2">
        {contas.length === 0 && (
          <li className="py-1 text-xs text-slate-500">
            Nenhuma conta cadastrada. Configure caixa físico e maquininha.
          </li>
        )}
        {contas.map((c) => (
          <li key={c.id} className="flex items-center justify-between py-1 text-xs">
            <span className="font-regular font-bold">{c.nome}</span>
            <span className="tabular-nums font-bold ">{formatCents(c.saldoAtual)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
};
