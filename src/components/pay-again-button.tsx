"use client";

import { pagarCompromisso } from "@/app/actions/financeiro";
import { CurrencyInput } from "@/components/currency-input";
import { Toast, type ToastMessage } from "@/components/toast";
import { reaisToCents } from "@/lib/money";
import { useDelayedUnmount } from "@/lib/use-delayed-unmount";
import { cn } from "@/lib/utils";
import { Check, HandCoins, PlusCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface PayAgainButtonProps {
  compromissoId: string;
  nome: string;
  buttonLabel?: string;
  /** Source account the extra payment leaves from (Conta do Comércio). */
  contaOrigem?: { id: string; nome: string };
}

export const PayAgainButton = ({
  compromissoId,
  nome,
  buttonLabel = "Novo pagamento",
  contaOrigem,
}: PayAgainButtonProps) => {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [valor, setValor] = useState(0); // reais
  const [toast, setToast] = useState<(ToastMessage & { id: number }) | null>(null);
  const { mounted, leaving, finishExit } = useDelayedUnmount(open);

  const handleConfirm = async () => {
    const centavos = reaisToCents(valor);
    if (centavos <= 0) {
      setToast({
        id: Date.now(),
        variant: "error",
        message: "Informe um valor maior que zero.",
      });
      return;
    }
    if (!contaOrigem) {
      setToast({
        id: Date.now(),
        variant: "error",
        message: "Nenhuma conta de origem disponível.",
      });
      return;
    }
    setIsSaving(true);
    try {
      const result = await pagarCompromisso({
        compromissoId,
        contaId: contaOrigem.id,
        valorCentavos: centavos,
      });
      if (result.ok) {
        setOpen(false);
        setValor(0);
        setToast({ id: Date.now(), variant: "success", message: "Pagamento registrado!" });
        router.refresh();
      } else {
        setToast({ id: Date.now(), variant: "error", message: `Erro: ${result.error}` });
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      {toast && <Toast key={toast.id} toast={toast} onDismiss={() => setToast(null)} />}

      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-full bg-brand-blue px-2.5 py-2 text-[11px] font-bold text-white transition-colors hover:bg-indigo-100"
      >
        <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
        {buttonLabel}
      </button>

      {mounted && (
        <dialog
          open
          aria-labelledby="pay-again-title"
          className={cn(
            "fixed inset-0 z-50 m-0 flex h-full max-h-none w-full max-w-none items-center justify-center border-0 bg-slate-900/50 p-4 backdrop-blur-sm",
            leaving ? "animate-backdrop-out" : "animate-backdrop-in",
          )}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
        >
          <div
            className={cn(
              "flex w-full max-w-xs flex-col items-center gap-3 rounded-3xl bg-white p-6 text-center shadow-2xl",
              leaving ? "animate-modal-out" : "animate-modal-in",
            )}
            onAnimationEnd={(e) => {
              if (leaving && e.target === e.currentTarget) finishExit();
            }}
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500">
              <HandCoins className="h-8 w-8" aria-hidden="true" />
            </div>
            <h3 id="pay-again-title" className="text-lg font-extrabold text-slate-900">
              Pagar &quot;{nome}&quot;
            </h3>
            <p className="text-sm font-medium text-slate-500">
              Registre um pagamento extra
              {contaOrigem ? ` saindo de "${contaOrigem.nome}"` : ""}.
            </p>

            <div className="w-full text-left">
              <CurrencyInput
                id={`valor-extra-${compromissoId}`}
                label="Valor"
                value={valor}
                onChange={setValor}
              />
            </div>

            <div className="mt-2 flex w-full flex-col gap-2">
              <button
                type="button"
                onClick={handleConfirm}
                disabled={isSaving}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-indigo-500 text-sm font-bold text-white shadow-sm transition-transform hover:bg-indigo-600 active:scale-95 disabled:opacity-60"
              >
                <Check className="h-5 w-5" aria-hidden="true" />
                <span>{isSaving ? "Salvando..." : "Confirmar pagamento"}</span>
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={isSaving}
                className="h-12 w-full rounded-2xl bg-slate-100 text-sm font-bold text-slate-700 transition-transform hover:bg-slate-200 active:scale-95"
              >
                Cancelar
              </button>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
};
