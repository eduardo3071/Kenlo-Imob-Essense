"use client";

import { useActionState } from "react";
import { RefreshCw } from "lucide-react";
import { sincronizarAgora } from "./actions";

export function Sincronizar() {
  const [estado, acao, pendente] = useActionState(sincronizarAgora, {});
  return (
    <form action={acao} className="space-y-3">
      <label className="block">
        <span className="rotulo">Ou envie um arquivo do Kenlo: XML ou a planilha CSV (opcional)</span>
        <input
          name="arquivo"
          type="file"
          accept=".xml,.csv,text/xml,application/xml,text/csv"
          className="campo file:mr-3 file:rounded-lg file:border-0 file:bg-verde-100 file:px-3 file:py-1"
        />
        <span className="mt-1 block text-xs text-grafite/55">
          Planilha: no Kenlo, abra Menu → Imóveis → Portais → Visualizar carga → Excel. Ela traz código, tipo, valores, áreas, bairro, cidade e captador,
          mas não traz fotos nem descrição.
        </span>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="inativar" defaultChecked className="size-4 accent-verde-900" />
        Marcar como inativos os imóveis do Kenlo que saíram do feed XML (não se aplica à planilha)
      </label>
      <button className="btn-cobre" disabled={pendente}>
        <RefreshCw size={16} className={pendente ? "animate-spin" : ""} /> {pendente ? "Sincronizando…" : "Sincronizar agora"}
      </button>
      {estado.ok && <p className="rounded-xl bg-verde-100 p-3 text-sm text-verde-900">{estado.ok}</p>}
      {estado.erro && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{estado.erro}</p>}
    </form>
  );
}
