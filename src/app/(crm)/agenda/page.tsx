import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { getEquipe, getSessao } from "@/lib/auth";
import { getOpcoes } from "@/lib/opcoes";
import { Janela, SelectAuto } from "@/components/client";
import { Cabecalho, Secao } from "@/components/ui";
import { ListaAtividades } from "@/components/historico";
import { ROTULOS, hora } from "@/lib/format";
import type { Atividade } from "@/lib/types";
import { AtividadeForm } from "./atividade-form";

export const metadata = { title: "Agenda" };

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const COR_TIPO: Record<Atividade["tipo"], string> = {
  visita: "border-l-cobre bg-cobre-100/60",
  ligacao: "border-l-verde-700 bg-verde-50",
  whatsapp: "border-l-green-600 bg-green-50",
  reuniao: "border-l-verde-900 bg-verde-100",
  email: "border-l-sky-600 bg-sky-50",
  tarefa: "border-l-grafite bg-nevoa/60",
};

/** Data (AAAA-MM-DD) no fuso de Brasília. */
const diaBR = (d: Date) => new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 10);

export default async function AgendaPage({ searchParams }: PageProps<"/agenda">) {
  const sp = await searchParams;
  const p = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const { supabase, user } = await getSessao();
  const [equipe, opcoes] = await Promise.all([getEquipe(), getOpcoes()]);

  const hojeStr = diaBR(new Date());
  const base = new Date(`${p("semana") || hojeStr}T12:00:00-03:00`);
  const inicio = new Date(base);
  inicio.setUTCDate(base.getUTCDate() - base.getUTCDay());
  const dias = Array.from({ length: 7 }, (_, n) => {
    const d = new Date(inicio);
    d.setUTCDate(inicio.getUTCDate() + n);
    return diaBR(d);
  });
  const desloca = (n: number) => {
    const d = new Date(inicio);
    d.setUTCDate(d.getUTCDate() + n);
    return `/agenda?${new URLSearchParams({ semana: diaBR(d), ...(p("corretor") ? { corretor: p("corretor") } : {}) })}`;
  };

  const corretor = p("corretor") === "todos" ? "" : p("corretor") || user.id;
  let q = supabase
    .from("atividades")
    .select("*")
    .gte("data_hora", new Date(`${dias[0]}T00:00:00-03:00`).toISOString())
    .lte("data_hora", new Date(`${dias[6]}T23:59:59-03:00`).toISOString())
    .order("data_hora");
  if (corretor) q = q.eq("corretor_id", corretor);

  let pend = supabase.from("atividades").select("*").eq("concluida", false).lt("data_hora", new Date().toISOString()).order("data_hora").limit(30);
  if (corretor) pend = pend.eq("corretor_id", corretor);

  const [{ data: semana }, { data: atrasadas }] = await Promise.all([q, pend]);
  const atividades = (semana ?? []) as Atividade[];
  const nomes = Object.fromEntries(equipe.map((e) => [e.id, e.nome]));
  const fmtMes = new Date(`${dias[0]}T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  return (
    <>
      <Cabecalho
        titulo="Agenda"
        subtitulo="Visitas, ligações, reuniões e tarefas da equipe"
        acoes={
          <Janela titulo="Nova atividade" botao={<><Plus size={16} /> Nova atividade</>}>
            <AtividadeForm equipe={equipe} contatos={opcoes.contatos} imoveis={opcoes.imoveis} />
          </Janela>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link href={desloca(-7)} className="btn-secundario btn-sm" aria-label="Semana anterior">
          <ChevronLeft size={16} />
        </Link>
        <Link href="/agenda" className="btn-secundario btn-sm">
          Hoje
        </Link>
        <Link href={desloca(7)} className="btn-secundario btn-sm" aria-label="Próxima semana">
          <ChevronRight size={16} />
        </Link>
        <span className="ml-2 font-medium text-verde-900 capitalize">{fmtMes}</span>
        <form className="ml-auto">
          {p("semana") && <input type="hidden" name="semana" value={p("semana")} />}
          <SelectAuto name="corretor" defaultValue={p("corretor") || user.id} className="campo w-auto">
            <option value="todos">Toda a equipe</option>
            {equipe.map((e) => (
              <option key={e.id} value={e.id}>
                {e.id === user.id ? `Minha agenda (${e.nome})` : e.nome}
              </option>
            ))}
          </SelectAuto>
        </form>
      </div>

      <div className="card mb-6 grid grid-cols-1 divide-y divide-black/5 overflow-hidden md:grid-cols-7 md:divide-x md:divide-y-0">
        {dias.map((dia, n) => {
          const doDia = atividades.filter((a) => diaBR(new Date(a.data_hora)) === dia);
          const ehHoje = dia === hojeStr;
          return (
            <div key={dia} className={`min-h-40 p-2 ${ehHoje ? "bg-cobre-100/30" : ""}`}>
              <p className={`mb-2 text-xs font-medium ${ehHoje ? "text-cobre-600" : "text-grafite/60"}`}>
                {DIAS[n]} <span className={`ml-1 ${ehHoje ? "rounded-full bg-cobre px-1.5 text-white" : ""}`}>{dia.slice(8)}</span>
              </p>
              <div className="space-y-1.5">
                {doDia.map((a) => (
                  <div key={a.id} className={`rounded-lg border-l-4 px-2 py-1 text-xs ${COR_TIPO[a.tipo]} ${a.concluida ? "opacity-45 line-through" : ""}`}>
                    <p className="font-medium">{hora(a.data_hora)} · {ROTULOS.tipoAtividade[a.tipo]}</p>
                    <p className="line-clamp-2">
                      {a.contato_id ? (
                        <Link href={`/contatos/${a.contato_id}`} className="hover:underline">
                          {a.titulo}
                        </Link>
                      ) : (
                        a.titulo
                      )}
                    </p>
                    {!corretor && a.corretor_id && <p className="text-[0.625rem] text-grafite/50">{nomes[a.corretor_id]}</p>}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Secao titulo="Atividades desta semana">
          <ListaAtividades itens={atividades} nomes={nomes} />
        </Secao>
        <Secao titulo={`Atrasadas (${(atrasadas ?? []).length})`}>
          <ListaAtividades itens={(atrasadas ?? []) as Atividade[]} nomes={nomes} />
        </Secao>
      </div>
    </>
  );
}
