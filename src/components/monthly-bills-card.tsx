"use client";

import { listarPagamentosContasMes } from "@/app/actions/financeiro";
import { ConfirmPaidAmountButton } from "@/components/confirm-paid-amount-button";
import { PayAgainButton } from "@/components/pay-again-button";
import { currentMonthKey, formatMonthLabel, shiftMonth } from "@/lib/dates";
import type { Compromisso, Conta } from "@/lib/finance";
import type { Pagamento } from "@/lib/finance/data";
import { type Cents, formatCents } from "@/lib/money";
import { cn } from "@/lib/utils";
import { CalendarClock, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

interface MonthlyBillsCardProps {
  contasFixas: Compromisso[];
  contas: Conta[];
  /** Total paid toward commitments during the current month (all cycles). */
  pagoMesAtual: Cents;
}

const navButtonClass =
  "flex h-9 w-9 items-center justify-center rounded-xl bg-white text-slate-600 shadow-sm transition-all active:scale-95 active:bg-slate-200";

const formatData = (iso: string) => iso.split("-").reverse().join("/");

export const MonthlyBillsCard = ({ contasFixas, contas, pagoMesAtual }: MonthlyBillsCardProps) => {
  const mesAtual = currentMonthKey();
  const [mes, setMes] = useState(mesAtual);
  const [historico, setHistorico] = useState<Pagamento[]>([]);
  const [carregando, setCarregando] = useState(false);

  const mesCorrente = mes === mesAtual;

  useEffect(() => {
    if (mesCorrente) return;
    let ativo = true;
    setCarregando(true);
    listarPagamentosContasMes(mes)
      .then((rows) => {
        if (ativo) setHistorico(rows);
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [mes, mesCorrente]);

  const faltaDe = (c: Compromisso) =>
    Math.max(0, (c.valorEfetivo ?? c.valorPrevisto) - c.valorPago);
  // Extra payments leave from Conta do Comércio — same default as the "Pagar
  // conta" flow — excluding the bill's settlement destination account.
  const contaOrigemDe = (c: Compromisso) =>
    contas.find((k) => k.tipo === "BANCO" && k.id !== c.destinoContaId) ??
    contas.find((k) => k.id !== c.destinoContaId);
  const totalAPagar = contasFixas.reduce((acc, c) => acc + faltaDe(c), 0);

  // Past months group the month's payment ledger per bill; deleted bills fall
  // back to their stored "Pagamento <nome>" description as the label.
  const gruposPagos = useMemo(() => {
    const mapa = new Map<string, { nome: string; total: number; itens: Pagamento[] }>();
    for (const p of historico) {
      const nome = p.compromissoNome ?? p.descricao ?? "Conta";
      const g = mapa.get(nome) ?? { nome, total: 0, itens: [] };
      g.total += p.valor;
      g.itens.push(p);
      mapa.set(nome, g);
    }
    return [...mapa.values()];
  }, [historico]);
  // Past months sum the fetched ledger; the current month uses the dashboard's
  // authoritative figure, since historico is never loaded for it.
  const totalPagoMes = mesCorrente ? pagoMesAtual : historico.reduce((acc, p) => acc + p.valor, 0);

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
            Pagamentos Mensais
          </h3>
          <p className="text-xs text-slate-500">Cada conta tem seu dia de vencimento.</p>
        </div>
      </div>

      <div className="mb-3 flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 p-1.5">
        <button
          type="button"
          aria-label="Mês anterior"
          onClick={() => setMes(shiftMonth(mes, -1))}
          className={navButtonClass}
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <span className="text-sm font-bold text-slate-800">{formatMonthLabel(mes)}</span>
        <button
          type="button"
          aria-label="Próximo mês"
          onClick={() => setMes(shiftMonth(mes, 1))}
          disabled={mesCorrente}
          className={cn(navButtonClass, "disabled:cursor-not-allowed disabled:opacity-40")}
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {mesCorrente ? (
        <div id="contas-mensais">
          <ul className="space-y-3 pt-3">
            {contasFixas.length === 0 && (
              <li className="py-1 text-xs text-slate-500">Nenhuma conta fixa cadastrada.</li>
            )}
            {contasFixas.map((c) => {
              const total = c.valorEfetivo ?? c.valorPrevisto;
              const falta = faltaDe(c);
              const pago = c.status === "PAGO";
              return (
                <li key={c.id} className="text-xs border-b border-slate-100 pb-2">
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
                      {c.valorPago > 0 && `pago ${formatCents(c.valorPago)} · `}
                      {formatCents(Math.round(total / 30))}/dia
                    </span>
                  </div>
                  {c.valorPago > 0 && (
                    <div className="flex gap-2">
                      <div className="min-w-0 flex-1">
                        <PayAgainButton
                          compromissoId={c.id}
                          nome={c.nome}
                          buttonLabel="Novo Pagamento"
                          contaOrigem={contaOrigemDe(c)}
                        />
                      </div>
                      {falta > 0 && (
                        <div className="min-w-0 flex-1">
                          <ConfirmPaidAmountButton
                            compromissoId={c.id}
                            nome={c.nome}
                            valorPago={c.valorPago}
                            buttonLabel="Fechar?"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {contasFixas.length > 0 && (
            <>
              <div className="mt-3 flex items-center justify-between pt-3 text-xs">
                <span className="font-medium text-slate-500">Total pago</span>
                <span className="tabular-nums font-bold text-slate-800">
                  {formatCents(totalPagoMes)}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-500">Total a pagar</span>
                <span className="tabular-nums font-bold text-slate-800">
                  {formatCents(totalAPagar)}
                </span>
              </div>
            </>
          )}
        </div>
      ) : (
        <>
          {carregando ? (
            <p className="border-t border-slate-100 py-6 pt-3 text-center text-xs font-medium text-slate-400">
              Carregando…
            </p>
          ) : gruposPagos.length === 0 ? (
            <p className="border-t border-slate-100 py-6 pt-3 text-center text-xs font-medium text-slate-400">
              Nenhuma conta paga neste mês.
            </p>
          ) : (
            <>
              <ul className="space-y-3 border-t border-slate-100 pt-3">
                {gruposPagos.map((g) => (
                  <li key={g.nome} className="text-xs">
                    <div className="flex items-center justify-between py-0.5">
                      <span className="font-medium text-emerald-600">{g.nome}</span>
                      <span className="tabular-nums font-bold text-emerald-600">
                        {formatCents(g.total)}
                      </span>
                    </div>
                    {g.itens.length === 1 ? (
                      <div className="flex items-center justify-between font-normal text-emerald-400">
                        <span>pago em {formatData(g.itens[0].dataReferencia)}</span>
                        <span className="tabular-nums">{g.itens[0].contaNome}</span>
                      </div>
                    ) : (
                      g.itens.map((i) => (
                        <div
                          key={i.id}
                          className="flex items-center justify-between font-normal text-emerald-400"
                        >
                          <span>pago em {formatData(i.dataReferencia)}</span>
                          <span className="tabular-nums">{formatCents(i.valor)}</span>
                        </div>
                      ))
                    )}
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                <span className="font-medium text-slate-500">Total pago</span>
                <span className="tabular-nums font-bold text-slate-800">
                  {formatCents(totalPagoMes)}
                </span>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
};
