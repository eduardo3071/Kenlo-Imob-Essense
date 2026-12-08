import { BotaoEnviar } from "@/components/client";
import { Campo } from "@/components/ui";
import type { Contrato, Profile } from "@/lib/types";
import { salvarContrato } from "./actions";

type Opcao = { id: string; rotulo: string };

export function ContratoForm({
  contrato,
  equipe,
  contatos,
  imoveis,
  padrao,
}: {
  contrato?: Contrato;
  equipe: Profile[];
  contatos: Opcao[];
  imoveis: Opcao[];
  padrao?: Partial<Contrato>;
}) {
  const c = { ...padrao, ...contrato };
  const sel = (name: string, valor: string | null | undefined, opcoes: Opcao[]) => (
    <select name={name} defaultValue={valor ?? ""} className="campo">
      <option value="">—</option>
      {opcoes.map((o) => (
        <option key={o.id} value={o.id}>
          {o.rotulo}
        </option>
      ))}
    </select>
  );
  return (
    <form action={salvarContrato} className="grid gap-4 sm:grid-cols-3">
      {contrato && <input type="hidden" name="id" value={contrato.id} />}
      {c.negocio_id && <input type="hidden" name="negocio_id" value={c.negocio_id} />}
      <Campo rotulo="Número">
        <input name="numero" defaultValue={c.numero ?? ""} className="campo" placeholder="Gerado automaticamente" />
      </Campo>
      <Campo rotulo="Tipo">
        <select name="tipo" defaultValue={c.tipo ?? "venda"} className="campo">
          <option value="venda">Compra e venda</option>
          <option value="locacao">Locação</option>
          <option value="administracao">Administração</option>
        </select>
      </Campo>
      <Campo rotulo="Status">
        <select name="status" defaultValue={c.status ?? "rascunho"} className="campo">
          <option value="rascunho">Rascunho</option>
          <option value="assinado">Assinado</option>
          <option value="vigente">Vigente</option>
          <option value="encerrado">Encerrado</option>
          <option value="cancelado">Cancelado</option>
        </select>
      </Campo>
      <Campo rotulo="Imóvel" className="sm:col-span-3">
        {sel("imovel_id", c.imovel_id, imoveis)}
      </Campo>
      <Campo rotulo="Comprador / locatário">{sel("cliente_id", c.cliente_id, contatos)}</Campo>
      <Campo rotulo="Proprietário / locador">{sel("proprietario_id", c.proprietario_id, contatos)}</Campo>
      <Campo rotulo="Corretor">
        <select name="corretor_id" defaultValue={c.corretor_id ?? ""} className="campo">
          <option value="">Eu mesmo</option>
          {equipe.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Valor do contrato (R$) *">
        <input name="valor" required inputMode="decimal" defaultValue={c.valor ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Comissão (%)">
        <input name="comissao_percentual" inputMode="decimal" defaultValue={c.comissao_percentual ?? 6} className="campo" />
      </Campo>
      <Campo rotulo="Valor da comissão (R$)">
        <input name="valor_comissao" inputMode="decimal" defaultValue={c.valor_comissao ?? ""} className="campo" placeholder="Calculado pelo %" />
      </Campo>
      <Campo rotulo="Data de assinatura">
        <input name="data_assinatura" type="date" defaultValue={c.data_assinatura ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Início da vigência">
        <input name="inicio_vigencia" type="date" defaultValue={c.inicio_vigencia ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Fim da vigência">
        <input name="fim_vigencia" type="date" defaultValue={c.fim_vigencia ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Dia de vencimento (locação)">
        <input name="dia_vencimento" type="number" min={1} max={31} defaultValue={c.dia_vencimento ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Índice de reajuste">
        <select name="indice_reajuste" defaultValue={c.indice_reajuste ?? ""} className="campo">
          <option value="">—</option>
          <option>IGP-M</option>
          <option>IPCA</option>
          <option>INPC</option>
          <option>IVAR</option>
        </select>
      </Campo>
      <label className="flex items-end gap-2 pb-2 text-sm">
        <input type="checkbox" name="comissao_paga" defaultChecked={c.comissao_paga} className="size-4 accent-verde-900" />
        Comissão já recebida
      </label>
      <Campo rotulo="Observações / cláusulas especiais" className="sm:col-span-3">
        <textarea name="observacoes" rows={3} defaultValue={c.observacoes ?? ""} className="campo" />
      </Campo>
      <div className="flex justify-end sm:col-span-3">
        <BotaoEnviar>{contrato ? "Salvar contrato" : "Gerar contrato"}</BotaoEnviar>
      </div>
    </form>
  );
}
