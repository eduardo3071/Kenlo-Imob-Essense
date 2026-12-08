import { BotaoEnviar } from "@/components/client";
import { Campo } from "@/components/ui";
import { TIPOS_IMOVEL } from "@/lib/format";
import type { Imovel, Profile } from "@/lib/types";
import { salvarImovel } from "./actions";

export function ImovelForm({
  imovel,
  equipe,
  proprietarios,
}: {
  imovel?: Imovel;
  equipe: Profile[];
  proprietarios: { id: string; rotulo: string }[];
}) {
  const i = imovel;
  const num = (v: number | null | undefined) => (v == null ? "" : String(v));
  return (
    <form action={salvarImovel} className="grid gap-4 sm:grid-cols-4">
      {i && <input type="hidden" name="id" value={i.id} />}
      {i?.origem === "kenlo" && (
        <p className="rounded-xl bg-cobre-100 p-3 text-sm text-cobre-600 sm:col-span-4">
          Este imóvel veio do Kenlo. A próxima sincronização pode sobrescrever dados como preço, descrição e fotos.
        </p>
      )}
      <Campo rotulo="Código">
        <input name="codigo" defaultValue={i?.codigo ?? ""} className="campo" placeholder="Ex.: AP0123" />
      </Campo>
      <Campo rotulo="Título *" className="sm:col-span-3">
        <input name="titulo" required defaultValue={i?.titulo} className="campo" placeholder="Apartamento 3 dormitórios com varanda gourmet" />
      </Campo>
      <Campo rotulo="Tipo">
        <select name="tipo" defaultValue={i?.tipo ?? "Apartamento"} className="campo">
          {Array.from(new Set([...(i?.tipo ? [i.tipo] : []), ...TIPOS_IMOVEL])).map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Finalidade">
        <select name="finalidade" defaultValue={i?.finalidade ?? "venda"} className="campo">
          <option value="venda">Venda</option>
          <option value="locacao">Locação</option>
          <option value="venda_locacao">Venda e locação</option>
        </select>
      </Campo>
      <Campo rotulo="Status">
        <select name="status" defaultValue={i?.status ?? "disponivel"} className="campo">
          <option value="disponivel">Disponível</option>
          <option value="reservado">Reservado</option>
          <option value="vendido">Vendido</option>
          <option value="alugado">Alugado</option>
          <option value="inativo">Inativo</option>
        </select>
      </Campo>
      <Campo rotulo="Corretor captador">
        <select name="corretor_id" defaultValue={i?.corretor_id ?? ""} className="campo">
          <option value="">—</option>
          {equipe.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
      </Campo>

      <Campo rotulo="Valor de venda (R$)">
        <input name="valor_venda" inputMode="decimal" defaultValue={num(i?.valor_venda)} className="campo" />
      </Campo>
      <Campo rotulo="Aluguel (R$/mês)">
        <input name="valor_locacao" inputMode="decimal" defaultValue={num(i?.valor_locacao)} className="campo" />
      </Campo>
      <Campo rotulo="Condomínio (R$)">
        <input name="condominio" inputMode="decimal" defaultValue={num(i?.condominio)} className="campo" />
      </Campo>
      <Campo rotulo="IPTU (R$)">
        <input name="iptu" inputMode="decimal" defaultValue={num(i?.iptu)} className="campo" />
      </Campo>

      <Campo rotulo="Área útil (m²)">
        <input name="area_util" inputMode="decimal" defaultValue={num(i?.area_util)} className="campo" />
      </Campo>
      <Campo rotulo="Área total (m²)">
        <input name="area_total" inputMode="decimal" defaultValue={num(i?.area_total)} className="campo" />
      </Campo>
      <Campo rotulo="Quartos">
        <input name="quartos" type="number" min={0} defaultValue={num(i?.quartos)} className="campo" />
      </Campo>
      <Campo rotulo="Suítes">
        <input name="suites" type="number" min={0} defaultValue={num(i?.suites)} className="campo" />
      </Campo>
      <Campo rotulo="Banheiros">
        <input name="banheiros" type="number" min={0} defaultValue={num(i?.banheiros)} className="campo" />
      </Campo>
      <Campo rotulo="Vagas">
        <input name="vagas" type="number" min={0} defaultValue={num(i?.vagas)} className="campo" />
      </Campo>
      <Campo rotulo="Proprietário" className="sm:col-span-2">
        <select name="proprietario_id" defaultValue={i?.proprietario_id ?? ""} className="campo">
          <option value="">—</option>
          {proprietarios.map((p) => (
            <option key={p.id} value={p.id}>
              {p.rotulo}
            </option>
          ))}
        </select>
      </Campo>

      <Campo rotulo="CEP">
        <input name="cep" defaultValue={i?.cep ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Endereço" className="sm:col-span-2">
        <input name="endereco" defaultValue={i?.endereco ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Número">
        <input name="numero" defaultValue={i?.numero ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Complemento">
        <input name="complemento" defaultValue={i?.complemento ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Bairro">
        <input name="bairro" defaultValue={i?.bairro ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Cidade">
        <input name="cidade" defaultValue={i?.cidade ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="UF">
        <input name="uf" maxLength={2} defaultValue={i?.uf ?? ""} className="campo uppercase" />
      </Campo>

      <Campo rotulo="Descrição" className="sm:col-span-4">
        <textarea name="descricao" rows={5} defaultValue={i?.descricao ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Características (uma por linha ou separadas por vírgula)" className="sm:col-span-4">
        <textarea name="caracteristicas" rows={3} defaultValue={i?.caracteristicas?.join("\n") ?? ""} className="campo" placeholder={"Piscina\nChurrasqueira\nVaranda gourmet"} />
      </Campo>
      <Campo rotulo="Fotos (URLs, uma por linha — a primeira é a capa)" className="sm:col-span-4">
        <textarea name="fotos" rows={3} defaultValue={i?.fotos?.join("\n") ?? ""} className="campo font-mono text-xs" />
      </Campo>
      <Campo rotulo="Enviar novas fotos" className="sm:col-span-4">
        <input name="arquivos" type="file" accept="image/*" multiple className="campo file:mr-3 file:rounded-lg file:border-0 file:bg-verde-100 file:px-3 file:py-1 file:text-verde-900" />
      </Campo>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="destaque" defaultChecked={i?.destaque} className="size-4 accent-verde-900" />
        Imóvel em destaque
      </label>
      <div className="flex justify-end sm:col-span-2">
        <BotaoEnviar>{i ? "Salvar imóvel" : "Cadastrar imóvel"}</BotaoEnviar>
      </div>
    </form>
  );
}
