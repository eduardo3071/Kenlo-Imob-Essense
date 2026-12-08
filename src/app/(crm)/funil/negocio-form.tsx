import { BotaoEnviar } from "@/components/client";
import { Campo } from "@/components/ui";
import type { Etapa, Negocio, Profile } from "@/lib/types";
import { salvarNegocio } from "./actions";

type Opcao = { id: string; rotulo: string };

export function NegocioForm({
  negocio,
  etapas,
  equipe,
  contatos,
  imoveis,
  contatoFixo,
  imovelFixo,
  abrirAoCriar = false,
}: {
  negocio?: Negocio;
  etapas: Etapa[];
  equipe: Profile[];
  contatos: Opcao[];
  imoveis: Opcao[];
  contatoFixo?: string;
  imovelFixo?: string;
  abrirAoCriar?: boolean;
}) {
  const n = negocio;
  return (
    <form action={salvarNegocio} className="grid gap-4 sm:grid-cols-2">
      {n && <input type="hidden" name="id" value={n.id} />}
      {abrirAoCriar && <input type="hidden" name="abrir" value="1" />}
      <Campo rotulo="Título *" className="sm:col-span-2">
        <input name="titulo" required defaultValue={n?.titulo} className="campo" placeholder="Ex.: Apto 3 dorms — Família Souza" />
      </Campo>
      {contatoFixo ? (
        <input type="hidden" name="contato_id" value={contatoFixo} />
      ) : (
        <Campo rotulo="Cliente / lead">
          <select name="contato_id" defaultValue={n?.contato_id ?? ""} className="campo">
            <option value="">—</option>
            {contatos.map((c) => (
              <option key={c.id} value={c.id}>
                {c.rotulo}
              </option>
            ))}
          </select>
        </Campo>
      )}
      <Campo rotulo="Imóvel">
        <select name="imovel_id" defaultValue={n?.imovel_id ?? imovelFixo ?? ""} className="campo">
          <option value="">Ainda não definido</option>
          {imoveis.map((i) => (
            <option key={i.id} value={i.id}>
              {i.rotulo}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Tipo">
        <select name="tipo" defaultValue={n?.tipo ?? "venda"} className="campo">
          <option value="venda">Venda</option>
          <option value="locacao">Locação</option>
        </select>
      </Campo>
      <Campo rotulo="Valor estimado (R$)">
        <input name="valor" inputMode="decimal" defaultValue={n?.valor ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Etapa">
        <select name="etapa_id" defaultValue={n?.etapa_id ?? etapas[0]?.id} className="campo">
          {etapas.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nome}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Previsão de fechamento">
        <input name="previsao_fechamento" type="date" defaultValue={n?.previsao_fechamento ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Corretor">
        <select name="corretor_id" defaultValue={n?.corretor_id ?? ""} className="campo">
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
      <Campo rotulo="Observações" className="sm:col-span-2">
        <textarea name="observacoes" rows={3} defaultValue={n?.observacoes ?? ""} className="campo" />
      </Campo>
      <div className="flex justify-end sm:col-span-2">
        <BotaoEnviar>{n ? "Salvar" : "Criar negócio"}</BotaoEnviar>
      </div>
    </form>
  );
}
