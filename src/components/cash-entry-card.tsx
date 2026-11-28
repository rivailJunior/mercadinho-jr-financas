"use client";

import { CalendarPopup } from "@/components/calendar-popup";
import { CurrencyInput } from "@/components/currency-input";
import { formatShortISODate, todayISODate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { CashEntry } from "@/types/cashClosing";
import { CheckCircle, ChevronDown } from "lucide-react";
import { useCallback, useState } from "react";

type ActiveTab = "entrada" | "saida";

export const QUICK_EXPENSE_TAGS = [
  { emoji: "🥬", label: "Mercadoria", value: "Repicao Mercadoria" },
  // { emoji: '🥬', label: 'Feira', value: 'Hortifrúti / Feira' },
  { emoji: "🧾", label: "Fornecedor", value: "Boleto de Fornecedor" },
  { emoji: "🔧", label: "Manutenção", value: "Agua /Luz / Telefone / Etc" },
];

export type ContaOpcao = "CAIXA_FISICO" | "MAQUININHA";

export const CONTA_OPCOES: { id: ContaOpcao; label: string }[] = [
  { id: "CAIXA_FISICO", label: "Dinheiro (gaveta)" },
  { id: "MAQUININHA", label: "Maquininha / Pix" },
];

interface CashEntryCardProps {
  cashValues: CashEntry;
  onCashChange: (values: CashEntry) => void;
  expenseValue: number;
  expenseDescription: string;
  onExpenseValueChange: (value: number) => void;
  onExpenseDescriptionChange: (description: string) => void;
  entradaConta: ContaOpcao;
  onEntradaContaChange: (conta: ContaOpcao) => void;
  saidaConta: ContaOpcao;
  onSaidaContaChange: (conta: ContaOpcao) => void;
  onSaveEntrada: () => void;
  onSaveSaida: () => void;
  isSaving: boolean;
  /** YYYY-MM-DD date the entry will be recorded on. */
  selectedDate: string;
  onSelectedDateChange: (date: string) => void;
}

export const ContaSelector = <T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (c: T) => void;
}) => (
  <div className="space-y-1.5">
    <span className="block text-xs font-bold uppercase tracking-wide text-slate-600">{label}</span>
    <div className="grid grid-cols-2 gap-2">
      {options.map((op) => (
        <button
          key={op.id}
          type="button"
          onClick={() => onChange(op.id)}
          aria-pressed={value === op.id}
          className={cn(
            "rounded-xl px-3 py-2.5 text-xs font-bold transition-all",
            value === op.id ? "bg-brand-blue text-white" : "bg-slate-100 text-slate-500",
          )}
        >
          {op.label}
        </button>
      ))}
    </div>
  </div>
);

export const CashEntryCard = ({
  cashValues,
  onCashChange,
  expenseValue,
  expenseDescription,
  onExpenseValueChange,
  onExpenseDescriptionChange,
  entradaConta,
  onEntradaContaChange,
  saidaConta,
  onSaidaContaChange,
  onSaveEntrada,
  onSaveSaida,
  isSaving,
  selectedDate,
  onSelectedDateChange,
}: CashEntryCardProps) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>("entrada");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const isToday = selectedDate === todayISODate();

  const handleCashFieldChange = useCallback(
    (field: keyof CashEntry) => (value: number) => {
      onCashChange({ ...cashValues, [field]: value });
    },
    [cashValues, onCashChange],
  );

  return (
    <section
      className="rounded-3xl border border-indigo-50/50 bg-white p-5 shadow-soft"
      aria-labelledby="cash-entry-title"
    >
      <div className="relative mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 animate-ping rounded-full bg-emerald-500" />
          <h2 id="cash-entry-title" className="text-base font-bold text-slate-700">
            Anotar Caixa do Dia
          </h2>
        </div>
        <div>
          <button
            type="button"
            aria-expanded={calendarOpen}
            aria-haspopup="dialog"
            onClick={() => setCalendarOpen((open) => !open)}
            className={cn(
              "flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors",
              isToday
                ? "bg-slate-100 text-slate-500 hover:bg-slate-200"
                : "bg-amber-100 text-amber-800 hover:bg-amber-200",
            )}
          >
            {isToday
              ? `Hoje: ${formatShortISODate(selectedDate)}`
              : `Lançando em ${formatShortISODate(selectedDate)}`}
            <ChevronDown
              className={cn("h-3 w-3 transition-transform", calendarOpen && "rotate-180")}
              aria-hidden="true"
            />
          </button>
          {calendarOpen && (
            <CalendarPopup
              mesAtual={selectedDate.slice(0, 7)}
              diaSelecionado={selectedDate}
              onSelect={onSelectedDateChange}
              onClose={() => setCalendarOpen(false)}
            />
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setActiveTab("entrada")}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-bold transition-all sm:text-sm",
            activeTab === "entrada"
              ? "bg-white text-emerald-700 font-extrabold shadow-sm"
              : "text-slate-500 hover:text-slate-800",
          )}
        >
          <span>Lançar Entrada (+)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("saida")}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition-all sm:text-sm",
            activeTab === "saida"
              ? "bg-white text-rose-600 font-extrabold shadow-sm"
              : "text-slate-500 hover:text-slate-800",
          )}
        >
          <span>Lançar Saída (-)</span>
        </button>
      </div>

      {/* Tab: Entrada */}
      {activeTab === "entrada" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3">
            <span className="block text-xs font-bold text-emerald-800">
              Registro de Vendas de Hoje
            </span>
            {/* <p className="mt-0.5 text-[11px] text-emerald-700">
              Somatória de todas as vendas do dia
            </p> */}
          </div>

          <div className="space-y-1.5">
            <CurrencyInput
              id="recebimento-bruto"
              label="Quanto entrou no caixa hoje?"
              value={cashValues.dinheiroGaveta + cashValues.cartao + cashValues.pix}
              onChange={handleCashFieldChange("dinheiroGaveta")}
              placeholder="0,00"
            />
          </div>

          <ContaSelector
            label="Onde entrou?"
            options={CONTA_OPCOES}
            value={entradaConta}
            onChange={onEntradaContaChange}
          />

          <div className="pt-1">
            <button
              type="button"
              onClick={onSaveEntrada}
              disabled={isSaving}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-linear-to-r from-emerald-500 to-teal-500 px-6 py-4 text-base font-extrabold text-white shadow-button-tap transition-all duration-150 hover:from-emerald-600 hover:to-teal-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <CheckCircle className="h-5 w-5" />
              {isSaving ? "Salvando..." : "Salvar Vendas do Dia (+)"}
            </button>
            <div className="mt-2.5 flex items-center justify-center gap-1.5 text-xs font-medium text-slate-400">
              <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />
              Sincroniza direto na planilha da família
            </div>
          </div>
        </div>
      )}

      {/* Tab: Saída */}
      {activeTab === "saida" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-rose-100 bg-rose-50 p-3">
            <span className="block text-xs font-bold text-rose-800">
              Registro de Saídas &amp; Despesas Rápidas
            </span>
          </div>

          <CurrencyInput
            id="saida-despesas"
            label="Valor que saiu:"
            value={expenseValue}
            onChange={onExpenseValueChange}
            placeholder="0,00"
          />

          <ContaSelector
            label="De onde saiu?"
            options={CONTA_OPCOES}
            value={saidaConta}
            onChange={onSaidaContaChange}
          />

          <div className="space-y-1.5">
            <label
              htmlFor="motivo-saida"
              className="block text-xs font-bold tracking-wide text-slate-600"
            >
              Com o que foi gasto? (Descrição simples)
            </label>
            <input
              id="motivo-saida"
              type="text"
              value={expenseDescription}
              onChange={(e) => onExpenseDescriptionChange(e.target.value)}
              placeholder="Ex: Fornecedor de pães, verdura da feira, conta de luz"
              className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition-all focus:border-indigo-500 focus:bg-white"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_EXPENSE_TAGS.map((tag) => (
                <button
                  key={tag.label}
                  type="button"
                  onClick={() => onExpenseDescriptionChange(tag.value)}
                  className="rounded-lg bg-slate-100 px-1.5 py-1 text-[10px] font-bold text-slate-600 hover:bg-slate-200"
                >
                  {tag.emoji} {tag.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={onSaveSaida}
              disabled={isSaving}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-linear-to-r from-rose-500 to-amber-500 px-6 py-4 text-base font-extrabold text-white shadow-card-coral transition-all duration-150 hover:from-rose-600 hover:to-amber-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <CheckCircle className="h-5 w-5" />
              {isSaving ? "Salvando..." : "Salvar Saída do Caixa (-)"}
            </button>
            <p className="mt-2 text-center text-xs font-medium text-slate-400">
              Deduz automaticamente da sobra limpa do dia.
            </p>
          </div>
        </div>
      )}
    </section>
  );
};
