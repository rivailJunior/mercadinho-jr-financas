"use client";

import { confirmarValorPagoCompromisso } from "@/app/actions/financeiro";
import { Toast, type ToastMessage } from "@/components/toast";
import { formatCents } from "@/lib/money";
import { useDelayedUnmount } from "@/lib/use-delayed-unmount";
import { cn } from "@/lib/utils";
import { BadgeCheck, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface ConfirmPaidAmountButtonProps {
  compromissoId: string;
  nome: string;
  buttonLabel?: string;
  /** The paid amount (cents) that becomes the bill's real value on confirm. */
  valorPago: number;
}

export const ConfirmPaidAmountButton = ({
  compromissoId,
  nome,
  buttonLabel = "Valor total pago?",
  valorPago,
}: ConfirmPaidAmountButtonProps) => {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<(ToastMessage & { id: number }) | null>(null);
  const { mounted, leaving, finishExit } = useDelayedUnmount(open);

  const handleConfirm = async () => {
    setIsSaving(true);
    try {
      const result = await confirmarValorPagoCompromisso({
        compromissoId,
        valorCentavos: valorPago,
      });
      if (result.ok) {
        setOpen(false);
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
        className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-full bg-brand-mint px-2.5 py-2 text-[11px] font-bold text-white transition-colors hover:bg-emerald-100"
      >
        <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
        {buttonLabel}
      </button>

      {mounted && (
        <dialog
          open
          aria-labelledby="confirm-paid-amount-title"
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
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-500">
              <BadgeCheck className="h-8 w-8" aria-hidden="true" />
            </div>
            <h3 id="confirm-paid-amount-title" className="text-lg font-extrabold text-slate-900">
              Confirmar valor total?
            </h3>
            <p className="text-sm font-medium text-slate-500">
              &quot;{nome}&quot; foi pago {formatCents(valorPago)}. Atualizar o valor da conta para
              esse total?
            </p>

            <div className="mt-2 flex w-full flex-col gap-2">
              <button
                type="button"
                onClick={handleConfirm}
                disabled={isSaving}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 text-sm font-bold text-white shadow-sm transition-transform hover:bg-emerald-600 active:scale-95 disabled:opacity-60"
              >
                <Check className="h-5 w-5" aria-hidden="true" />
                <span>{isSaving ? "Salvando..." : "Sim, atualizar valor"}</span>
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
