"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Galeria({ fotos, titulo }: { fotos: string[]; titulo: string }) {
  const [atual, setAtual] = useState(0);
  if (fotos.length === 0) {
    return (
      <div className="card grid aspect-[16/8] place-items-center bg-verde-50">
        <div className="text-center">
          <img src="/brand/isotipo-verde.png" alt="" className="mx-auto h-14 opacity-25" />
          <p className="mt-3 text-sm text-grafite/50">Sem fotos. Envie fotos em Editar.</p>
        </div>
      </div>
    );
  }
  const ir = (d: number) => setAtual((a) => (a + d + fotos.length) % fotos.length);
  return (
    <div className="card overflow-hidden p-0">
      <div className="relative aspect-[16/9] bg-black">
        <img src={fotos[atual]} alt={`${titulo} — foto ${atual + 1}`} className="size-full object-contain" />
        {fotos.length > 1 && (
          <>
            <button onClick={() => ir(-1)} className="absolute top-1/2 left-3 -translate-y-1/2 rounded-full bg-white/85 p-2 hover:bg-white" aria-label="Anterior">
              <ChevronLeft size={20} />
            </button>
            <button onClick={() => ir(1)} className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-white/85 p-2 hover:bg-white" aria-label="Próxima">
              <ChevronRight size={20} />
            </button>
            <span className="absolute right-3 bottom-3 rounded-md bg-black/60 px-2 py-0.5 text-xs text-white">
              {atual + 1} / {fotos.length}
            </span>
          </>
        )}
      </div>
      {fotos.length > 1 && (
        <div className="flex gap-2 overflow-x-auto p-3">
          {fotos.map((f, n) => (
            <button key={f + n} onClick={() => setAtual(n)} className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg ring-2 ${n === atual ? "ring-cobre" : "ring-transparent opacity-70"}`}>
              <img src={f} alt="" loading="lazy" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
