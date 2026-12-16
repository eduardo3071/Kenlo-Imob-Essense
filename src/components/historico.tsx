import { Check, Trash2 } from "lucide-react";
import { BotaoEnviar } from "@/components/client";
import { Selo } from "@/components/ui";
import { ROTULOS, dataHora } from "@/lib/format";
import type { Atividade, Interacao } from "@/lib/types";
import { adicionarInteracao } from "@/app/(crm)/contatos/actions";
import { alternarConclusao, excluirAtividade } from "@/app/(crm)/agenda/actions";

export function Historico({
  itens,
  nomes,
  contatoId,
  negocioId,
}: {
  itens: Interacao[];
  nomes: Record<string, string>;
  contatoId?: string | null;
  negocioId?: string | null;
}) {
  return (
    <div>
      <form action={adicionarInteracao} className="mb-5 space-y-2">
        {contatoId && <input type="hidden" name="contato_id" value={contatoId} />}
        {negocioId && <input type="hidden" name="negocio_id" value={negocioId} />}
        <textarea name="texto" required rows={2} placeholder="Registrar anotação, retorno de ligação, feedback de visita…" className="campo" />
        <div className="flex items-center justify-between gap-2">
          <select name="tipo" className="campo w-auto py-1.5 text-xs">
            <option value="nota">Anotação</option>
            <option value="ligacao">Ligação</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="email">E-mail</option>
            <option value="visita">Visita</option>
          </select>
          <BotaoEnviar className="btn-primario btn-sm">Registrar</BotaoEnviar>
        </div>
      </form>
      {itens.length === 0 ? (
        <p className="text-sm text-grafite/50">Nenhum registro ainda.</p>
      ) : (
        <ol className="relative space-y-4 border-l border-nevoa pl-5">
          {itens.map((i) => (
            <li key={i.id} className="relative">
              <span className={`absolute top-1.5 -left-[calc(1.5625rem+0.5px)] size-2.5 rounded-full ${i.tipo === "sistema" || i.tipo === "etapa" ? "bg-nevoa" : "bg-cobre"}`} />
              <p className="text-sm whitespace-pre-line">{i.texto}</p>
              <p className="mt-0.5 text-xs text-grafite/50">
                {dataHora(i.created_at)}
                {i.autor_id && nomes[i.autor_id] ? ` · ${nomes[i.autor_id]}` : ""}
                {i.tipo !== "nota" && i.tipo !== "sistema" ? ` · ${ROTULOS.tipoAtividade[i.tipo as keyof typeof ROTULOS.tipoAtividade] ?? (i.tipo === "kenlo" ? "Atendimento no Kenlo" : i.tipo)}` : ""}
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function ListaAtividades({ itens, nomes }: { itens: Atividade[]; nomes?: Record<string, string> }) {
  if (itens.length === 0) return <p className="text-sm text-grafite/50">Nenhuma atividade agendada.</p>;
  const agora = Date.now();
  return (
    <ul className="divide-y divide-black/5">
      {itens.map((a) => {
        const atrasada = !a.concluida && new Date(a.data_hora).getTime() < agora;
        return (
          <li key={a.id} className="flex items-start gap-3 py-2.5">
            <form action={alternarConclusao}>
              <input type="hidden" name="id" value={a.id} />
              <input type="hidden" name="concluida" value={String(!a.concluida)} />
              <button
                title={a.concluida ? "Reabrir" : "Concluir"}
                className={`mt-0.5 grid size-5 place-items-center rounded-md border ${a.concluida ? "border-verde-700 bg-verde-700 text-white" : "border-black/20 hover:border-verde-700"}`}
              >
                {a.concluida && <Check size={13} />}
              </button>
            </form>
            <div className="min-w-0 flex-1">
              <p className={`text-sm ${a.concluida ? "text-grafite/40 line-through" : ""}`}>{a.titulo}</p>
              <p className={`text-xs ${atrasada ? "font-medium text-red-600" : "text-grafite/50"}`}>
                {dataHora(a.data_hora)} · {ROTULOS.tipoAtividade[a.tipo]}
                {nomes && a.corretor_id && nomes[a.corretor_id] ? ` · ${nomes[a.corretor_id]}` : ""}
                {atrasada ? " · atrasada" : ""}
              </p>
            </div>
            {a.tipo === "visita" && !a.concluida && <Selo cor="cobre">Visita</Selo>}
            <form action={excluirAtividade}>
              <input type="hidden" name="id" value={a.id} />
              <button title="Excluir" className="p-1 text-grafite/30 hover:text-red-600">
                <Trash2 size={14} />
              </button>
            </form>
          </li>
        );
      })}
    </ul>
  );
}
