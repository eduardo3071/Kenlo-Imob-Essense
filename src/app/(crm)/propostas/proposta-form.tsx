import { BotaoEnviar } from "@/components/client";
import { Campo } from "@/components/ui";
import type { Proposta } from "@/lib/types";
import { salvarProposta } from "./actions";

type Opcao = { id: string; rotulo: string };

export function PropostaForm({
  proposta,
  negocioFixo,
  negocios = [],
  valorSugerido,
}: {
  proposta?: Proposta;
  negocioFixo?: string;
  negocios?: Opcao[];
  valorSugerido?: number | null;
}) {
  const p = proposta;
  return (
    <form action={salvarProposta} className="grid gap-4 sm:grid-cols-2">
      {p && <input type="hidden" name="id" value={p.id} />}
      {negocioFixo ? (
        <input type="hidden" name="negocio_id" value={negocioFixo} />
      ) : (
        <Campo rotulo="Negócio *" className="sm:col-span-2">
          <select name="negocio_id" required defaultValue={p?.negocio_id ?? ""} className="campo">
            <option value="">Selecione…</option>
            {negocios.map((n) => (
              <option key={n.id} value={n.id}>
                {n.rotulo}
              </option>
            ))}
          </select>
        </Campo>
      )}
      <Campo rotulo="Valor proposto (R$) *">
        <input name="valor" required inputMode="decimal" defaultValue={p?.valor ?? valorSugerido ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Status">
        <select name="status" defaultValue={p?.status ?? "enviada"} className="campo">
          <option value="rascunho">Rascunho</option>
          <option value="enviada">Enviada ao proprietário</option>
          <option value="contraproposta">Contraproposta</option>
          <option value="aceita">Aceita</option>
          <option value="recusada">Recusada</option>
        </select>
      </Campo>
      <Campo rotulo="Forma de pagamento">
        <select name="forma_pagamento" defaultValue={p?.forma_pagamento ?? ""} className="campo">
          <option value="">—</option>
          <option>À vista</option>
          <option>Financiamento bancário</option>
          <option>Financiamento + FGTS</option>
          <option>Permuta</option>
          <option>Parcelado direto com proprietário</option>
          <option>Consórcio</option>
          <option>Garantia: caução</option>
          <option>Garantia: fiador</option>
          <option>Garantia: seguro-fiança</option>
          <option>Garantia: título de capitalização</option>
        </select>
      </Campo>
      <Campo rotulo="Validade">
        <input name="validade" type="date" defaultValue={p?.validade ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Condições" className="sm:col-span-2">
        <textarea name="condicoes" rows={3} defaultValue={p?.condicoes ?? ""} className="campo" placeholder="Sinal, prazos, itens inclusos…" />
      </Campo>
      <div className="flex justify-end sm:col-span-2">
        <BotaoEnviar>{p ? "Salvar" : "Registrar proposta"}</BotaoEnviar>
      </div>
    </form>
  );
}
