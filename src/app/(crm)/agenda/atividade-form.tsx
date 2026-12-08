import { BotaoEnviar } from "@/components/client";
import { Campo } from "@/components/ui";
import { isoParaLocal } from "@/lib/format";
import type { Atividade, Profile } from "@/lib/types";
import { salvarAtividade } from "./actions";

type Opcao = { id: string; rotulo: string };

export function AtividadeForm({
  atividade,
  equipe,
  contatos = [],
  imoveis = [],
  contatoFixo,
  negocioFixo,
  imovelFixo,
}: {
  atividade?: Atividade;
  equipe: Profile[];
  contatos?: Opcao[];
  imoveis?: Opcao[];
  contatoFixo?: string | null;
  negocioFixo?: string;
  imovelFixo?: string | null;
}) {
  const a = atividade;
  const padrao = new Date(Date.now() + 24 * 3600_000);
  padrao.setUTCMinutes(0);
  return (
    <form action={salvarAtividade} className="grid gap-4 sm:grid-cols-2">
      {a && <input type="hidden" name="id" value={a.id} />}
      {negocioFixo && <input type="hidden" name="negocio_id" value={negocioFixo} />}
      <Campo rotulo="Tipo">
        <select name="tipo" defaultValue={a?.tipo ?? "visita"} className="campo">
          <option value="visita">Visita</option>
          <option value="ligacao">Ligação</option>
          <option value="whatsapp">WhatsApp</option>
          <option value="reuniao">Reunião</option>
          <option value="email">E-mail</option>
          <option value="tarefa">Tarefa</option>
        </select>
      </Campo>
      <Campo rotulo="Data e hora">
        <input name="data_hora" type="datetime-local" required defaultValue={isoParaLocal(a?.data_hora ?? padrao.toISOString())} className="campo" />
      </Campo>
      <Campo rotulo="Título *" className="sm:col-span-2">
        <input name="titulo" required defaultValue={a?.titulo} className="campo" placeholder="Ex.: Visita ao apartamento do Jardim Europa" />
      </Campo>
      {contatoFixo ? (
        <input type="hidden" name="contato_id" value={contatoFixo} />
      ) : (
        <Campo rotulo="Cliente / lead">
          <select name="contato_id" defaultValue={a?.contato_id ?? ""} className="campo">
            <option value="">—</option>
            {contatos.map((c) => (
              <option key={c.id} value={c.id}>
                {c.rotulo}
              </option>
            ))}
          </select>
        </Campo>
      )}
      {imovelFixo ? (
        <input type="hidden" name="imovel_id" value={imovelFixo} />
      ) : (
        <Campo rotulo="Imóvel">
          <select name="imovel_id" defaultValue={a?.imovel_id ?? ""} className="campo">
            <option value="">—</option>
            {imoveis.map((i) => (
              <option key={i.id} value={i.id}>
                {i.rotulo}
              </option>
            ))}
          </select>
        </Campo>
      )}
      <Campo rotulo="Duração (min)">
        <input name="duracao_min" type="number" min={5} step={5} defaultValue={a?.duracao_min ?? 60} className="campo" />
      </Campo>
      <Campo rotulo="Responsável">
        <select name="corretor_id" defaultValue={a?.corretor_id ?? ""} className="campo">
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
      <Campo rotulo="Descrição" className="sm:col-span-2">
        <textarea name="descricao" rows={3} defaultValue={a?.descricao ?? ""} className="campo" />
      </Campo>
      <div className="flex justify-end sm:col-span-2">
        <BotaoEnviar>{a ? "Salvar" : "Agendar"}</BotaoEnviar>
      </div>
    </form>
  );
}
