"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { X } from "lucide-react";

export function BotaoEnviar({ children, className = "btn-primario", pendente = "Salvando…" }: { children: ReactNode; className?: string; pendente?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? pendente : children}
    </button>
  );
}

/** Botão que abre um formulário em janela (modal). O formulário fecha ao enviar. */
export function Janela({
  botao,
  titulo,
  children,
  classeBotao = "btn-primario",
  largura = "max-w-2xl",
}: {
  botao: ReactNode;
  titulo: string;
  children: ReactNode;
  classeBotao?: string;
  largura?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [aberta, setAberta] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (aberta && !d.open) d.showModal();
    if (!aberta && d.open) d.close();
  }, [aberta]);

  return (
    <>
      <button type="button" className={classeBotao} onClick={() => setAberta(true)}>
        {botao}
      </button>
      <dialog
        ref={ref}
        onClose={() => setAberta(false)}
        onClick={(e) => e.target === ref.current && setAberta(false)}
        className={`m-auto w-[calc(100%-2rem)] ${largura} rounded-2xl bg-white p-0 shadow-2xl backdrop:bg-verde-900/40 backdrop:backdrop-blur-sm`}
      >
        {(
          <div className="max-h-[85vh] overflow-y-auto p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-medium text-verde-900">{titulo}</h2>
              <button type="button" aria-label="Fechar" onClick={() => setAberta(false)} className="rounded-lg p-1 hover:bg-nevoa">
                <X size={18} />
              </button>
            </div>
            <div
              onSubmitCapture={(e) => {
                const form = e.target as HTMLFormElement;
                if (form.checkValidity()) setTimeout(() => setAberta(false), 150);
              }}
            >
              {children}
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}

/** Botão que pede confirmação antes de enviar o formulário. */
export function BotaoConfirmar({ children, mensagem, className = "btn-perigo btn-sm" }: { children: ReactNode; mensagem: string; className?: string }) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(e) => {
        if (!confirm(mensagem)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

/** Select que envia o formulário assim que muda (filtros). */
export function SelectAuto(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}
