import { BotaoEnviar } from "@/components/client";
import { Campo } from "@/components/ui";
import { ORIGENS, TIPOS_IMOVEL } from "@/lib/format";
import type { Contato, Profile } from "@/lib/types";
import { salvarContato } from "./actions";

export function ContatoForm({
  contato,
  equipe,
  imoveis = [],
  tipoPadrao = "lead",
}: {
  contato?: Contato;
  equipe: Profile[];
  imoveis?: { id: string; codigo: string | null; titulo: string }[];
  tipoPadrao?: Contato["tipo"];
}) {
  const c = contato;
  return (
    <form action={salvarContato} className="grid gap-4 sm:grid-cols-2">
      {c && <input type="hidden" name="id" value={c.id} />}
      <Campo rotulo="Nome *" className="sm:col-span-2">
        <input name="nome" required defaultValue={c?.nome} className="campo" />
      </Campo>
      <Campo rotulo="Telefone / celular">
        <input name="telefone" defaultValue={c?.telefone ?? ""} className="campo" placeholder="(11) 99999-9999" />
      </Campo>
      <Campo rotulo="WhatsApp">
        <input name="whatsapp" defaultValue={c?.whatsapp ?? ""} className="campo" placeholder="Se diferente do telefone" />
      </Campo>
      <Campo rotulo="E-mail">
        <input name="email" type="email" defaultValue={c?.email ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="CPF / CNPJ">
        <input name="cpf_cnpj" defaultValue={c?.cpf_cnpj ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Tipo">
        <select name="tipo" defaultValue={c?.tipo ?? tipoPadrao} className="campo">
          <option value="lead">Lead</option>
          <option value="cliente">Cliente</option>
          <option value="proprietario">Proprietário</option>
        </select>
      </Campo>
      <Campo rotulo="Origem">
        <select name="origem" defaultValue={c?.origem ?? "Manual"} className="campo">
          {ORIGENS.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Temperatura">
        <select name="temperatura" defaultValue={c?.temperatura ?? "morno"} className="campo">
          <option value="frio">Frio</option>
          <option value="morno">Morno</option>
          <option value="quente">Quente</option>
        </select>
      </Campo>
      <Campo rotulo="Corretor responsável">
        <select name="corretor_id" defaultValue={c?.corretor_id ?? ""} className="campo">
          <option value="">Eu mesmo</option>
          {equipe
            .filter((p) => p.ativo)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
        </select>
      </Campo>

      <p className="mt-2 text-sm font-medium text-verde-900 sm:col-span-2">Perfil de interesse</p>
      <Campo rotulo="Interesse">
        <select name="interesse" defaultValue={c?.interesse ?? "compra"} className="campo">
          <option value="compra">Compra</option>
          <option value="locacao">Locação</option>
          <option value="ambos">Compra e locação</option>
          <option value="venda_imovel">Quer vender / alugar o imóvel</option>
        </select>
      </Campo>
      <Campo rotulo="Tipo de imóvel">
        <select name="tipo_imovel_interesse" defaultValue={c?.tipo_imovel_interesse ?? ""} className="campo">
          <option value="">Qualquer</option>
          {TIPOS_IMOVEL.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Orçamento mínimo (R$)">
        <input name="orcamento_min" inputMode="decimal" defaultValue={c?.orcamento_min ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Orçamento máximo (R$)">
        <input name="orcamento_max" inputMode="decimal" defaultValue={c?.orcamento_max ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Quartos (mínimo)">
        <input name="quartos_min" type="number" min={0} defaultValue={c?.quartos_min ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Cidade">
        <input name="cidade" defaultValue={c?.cidade ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Bairros de interesse" className="sm:col-span-2">
        <input name="bairros_interesse" defaultValue={c?.bairros_interesse ?? ""} className="campo" placeholder="Separe por vírgula" />
      </Campo>
      {imoveis.length > 0 && (
        <Campo rotulo="Imóvel de interesse" className="sm:col-span-2">
          <select name="imovel_interesse_id" defaultValue={c?.imovel_interesse_id ?? ""} className="campo">
            <option value="">Nenhum específico</option>
            {imoveis.map((i) => (
              <option key={i.id} value={i.id}>
                {i.codigo ? `${i.codigo} · ` : ""}
                {i.titulo}
              </option>
            ))}
          </select>
        </Campo>
      )}
      <Campo rotulo="Profissão">
        <input name="profissao" defaultValue={c?.profissao ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Data de nascimento">
        <input name="data_nascimento" type="date" defaultValue={c?.data_nascimento ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Observações" className="sm:col-span-2">
        <textarea name="observacoes" rows={3} defaultValue={c?.observacoes ?? ""} className="campo" />
      </Campo>
      {!c && (
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="criar_negocio" defaultChecked className="size-4 accent-verde-900" />
          Criar também um negócio no funil de vendas
        </label>
      )}
      <div className="flex justify-end sm:col-span-2">
        <BotaoEnviar>{c ? "Salvar alterações" : "Cadastrar"}</BotaoEnviar>
      </div>
    </form>
  );
}
