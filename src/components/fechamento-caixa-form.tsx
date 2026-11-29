"use client";

import { saveEntrada, saveSaida } from "@/app/actions/lancamentos";
import { CashEntryCard } from "@/components/cash-entry-card";
import { DailySummaryCard } from "@/components/daily-summary-card";
import { GreetingHeader } from "@/components/greeting-header";
import { Toast, type ToastMessage } from "@/components/toast";
import { todayISODate } from "@/lib/dates";
import type { CashEntry, DailySummary } from "@/types/cashClosing";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";

interface FechamentoCaixaFormProps {
  initialEntrada: number;
  initialSaida: number;
}

export const FechamentoCaixaForm = ({ initialEntrada, initialSaida }: FechamentoCaixaFormProps) => {
  const router = useRouter();
  const [cashEntry, setCashEntry] = useState<CashEntry>({
    dinheiroGaveta: 0,
    cartao: 0,
    pix: 0,
  });
  const [expenseValue, setExpenseValue] = useState(0);
  const [expenseDescription, setExpenseDescription] = useState("");
  const [entradaConta, setEntradaConta] = useState<"CAIXA_FISICO" | "MAQUININHA">("CAIXA_FISICO");
  const [saidaConta, setSaidaConta] = useState<"CAIXA_FISICO" | "MAQUININHA">("CAIXA_FISICO");
  const [dataReferencia, setDataReferencia] = useState(todayISODate());
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<(ToastMessage & { id: number }) | null>(null);

  const handleCashFieldChange = useCallback((field: keyof CashEntry, value: number) => {
    setCashEntry((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleDismissToast = useCallback(() => setToast(null), []);

  const handleSaveEntrada = useCallback(async () => {
    const total = cashEntry.dinheiroGaveta + cashEntry.cartao + cashEntry.pix;
    setIsSaving(true);
    try {
      const result = await saveEntrada({ total, conta: entradaConta, dataReferencia });
      if (result.ok) {
        setCashEntry({ dinheiroGaveta: 0, cartao: 0, pix: 0 });
        setDataReferencia(todayISODate());
        setToast({ id: Date.now(), variant: "success", message: "Entrada Salva!" });
        router.refresh();
      } else {
        setToast({
          id: Date.now(),
          variant: "error",
          message: `Erro ao salvar entrada: ${result.error}`,
        });
      }
    } finally {
      setIsSaving(false);
    }
  }, [cashEntry, entradaConta, dataReferencia, router]);

  const handleSaveSaida = useCallback(async () => {
    setIsSaving(true);
    try {
      const result = await saveSaida({
        valor: expenseValue,
        descricao: expenseDescription,
        conta: saidaConta,
        dataReferencia,
      });
      if (result.ok) {
        setExpenseValue(0);
        setExpenseDescription("");
        setDataReferencia(todayISODate());
        setToast({ id: Date.now(), variant: "success", message: "Saída Salva!" });
        router.refresh();
      } else {
        setToast({
          id: Date.now(),
          variant: "error",
          message: `Erro ao salvar saída: ${result.error}`,
        });
      }
    } finally {
      setIsSaving(false);
    }
  }, [expenseValue, expenseDescription, saidaConta, dataReferencia, router]);

  const summary: DailySummary = useMemo(() => {
    const totalEntradas =
      initialEntrada + cashEntry.dinheiroGaveta + cashEntry.cartao + cashEntry.pix;
    const totalSaidas = initialSaida + expenseValue;
    const sobraLimpa = totalEntradas - totalSaidas;

    return {
      totalEntradas,
      totalSaidas,
      sobraLimpa: Math.round(sobraLimpa * 100) / 100,
    };
  }, [initialEntrada, initialSaida, cashEntry, expenseValue]);

  return (
    <>
      {toast && <Toast key={toast.id} toast={toast} onDismiss={handleDismissToast} />}

      <GreetingHeader />

      <div className="space-y-6 px-5 pt-5">
        <CashEntryCard
          cashValues={cashEntry}
          onCashFieldChange={handleCashFieldChange}
          expenseValue={expenseValue}
          expenseDescription={expenseDescription}
          onExpenseValueChange={setExpenseValue}
          onExpenseDescriptionChange={setExpenseDescription}
          entradaConta={entradaConta}
          onEntradaContaChange={setEntradaConta}
          saidaConta={saidaConta}
          onSaidaContaChange={setSaidaConta}
          onSaveEntrada={handleSaveEntrada}
          onSaveSaida={handleSaveSaida}
          isSaving={isSaving}
          selectedDate={dataReferencia}
          onSelectedDateChange={setDataReferencia}
        />

        <DailySummaryCard summary={summary} />
      </div>
    </>
  );
};
