"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { moverNegocio } from "./actions";
import { moedaCompacta } from "@/lib/format";
import type { Etapa } from "@/lib/types";

export type CartaoNegocio = {
  id: string;
  titulo: string;
  etapa_id: string | null;
  valor: number | null;
  contato: string | null;
  imovel: string | null;
  corretor: string | null;
  previsao: string | null;
  parado_dias: number;
};

export function Quadro({ etapas, negocios }: { etapas: Etapa[]; negocios: CartaoNegocio[] }) {
  const [, startTransition] = useTransition();
  const [lista, mover] = useOptimistic(negocios, (atual, { id, etapa }: { id: string; etapa: string }) =>
    atual.map((n) => (n.id === id ? { ...n, etapa_id: etapa } : n)),
  );

  const soltar = (etapaId: string, e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.remove("ring-2");
    const id = e.dataTransfer.getData("text/plain");
    const n = lista.find((x) => x.id === id);
    if (!n || n.etapa_id === etapaId) return;
    startTransition(async () => {
      mover({ id, etapa: etapaId });
      await moverNegocio(id, etapaId);
    });
  };

  return (
    <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-4 lg:-mx-8 lg:px-8">
      {etapas.map((etapa) => {
        const itens = lista.filter((n) => n.etapa_id === etapa.id);
        const total = itens.reduce((s, n) => s + (Number(n.valor) || 0), 0);
        return (
          <section
            key={etapa.id}
            onDragOver={(e) => {
              e.preventDefault();
              e.currentTarget.classList.add("ring-2");
            }}
            onDragLeave={(e) => e.currentTarget.classList.remove("ring-2")}
            onDrop={(e) => soltar(etapa.id, e)}
            className="flex w-72 shrink-0 flex-col rounded-2xl bg-white/60 ring-cobre/50"
          >
            <header className="rounded-t-2xl border-t-4 bg-white p-3" style={{ borderTopColor: etapa.cor }}>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-verde-900">{etapa.nome}</h2>
                <span className="rounded-full bg-nevoa px-2 text-xs">{itens.length}</span>
              </div>
              <p className="mt-0.5 text-xs text-grafite/55">
                {moedaCompacta(total)} · {etapa.probabilidade}% de chance
              </p>
            </header>
            <div className="flex min-h-32 flex-1 flex-col gap-2 p-2">
              {itens.map((n) => (
                <article
                  key={n.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", n.id)}
                  className="cursor-grab rounded-xl border border-black/5 bg-white p-3 shadow-sm transition-shadow hover:shadow-md active:cursor-grabbing"
                >
                  <Link href={`/funil/${n.id}`} className="line-clamp-2 text-sm font-medium text-verde-900 hover:underline">
                    {n.titulo}
                  </Link>
                  {n.contato && <p className="mt-1 text-xs text-grafite/70">{n.contato}</p>}
                  {n.imovel && <p className="line-clamp-1 text-xs text-grafite/50">{n.imovel}</p>}
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="font-medium text-cobre-600">{n.valor ? moedaCompacta(n.valor) : "—"}</span>
                    <span className={n.parado_dias > 7 ? "text-red-600" : "text-grafite/45"} title="Dias sem movimentação">
                      {n.parado_dias}d
                    </span>
                  </div>
                  {n.corretor && <p className="mt-1 border-t border-black/5 pt-1 text-[0.6875rem] text-grafite/50">{n.corretor}</p>}
                </article>
              ))}
              {itens.length === 0 && <p className="py-6 text-center text-xs text-grafite/35">Arraste negócios para cá</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
