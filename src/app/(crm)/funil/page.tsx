import Link from "next/link";
import { Plus } from "lucide-react";
import { getEquipe, getSessao } from "@/lib/auth";
import { getOpcoes } from "@/lib/opcoes";
import { Janela, SelectAuto } from "@/components/client";
import { Cabecalho, Selo, corStatusNegocio } from "@/components/ui";
import { ROTULOS, data, moeda, moedaCompacta } from "@/lib/format";
import type { Negocio } from "@/lib/types";
import { NegocioForm } from "./negocio-form";
import { Quadro, type CartaoNegocio } from "./quadro";

export const metadata = { title: "Funil de vendas" };

type NegocioJoin = Negocio & { contatos: { nome: string } | null; imoveis: { titulo: string; codigo: string | null } | null };

export default async function FunilPage({ searchParams }: PageProps<"/funil">) {
  const sp = await searchParams;
  const p = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const status = p("status") || "aberto";
  const { supabase } = await getSessao();
  const [equipe, opcoes] = await Promise.all([getEquipe(), getOpcoes()]);

  let q = supabase.from("negocios").select("*, contatos(nome), imoveis(titulo,codigo)").eq("status", status).order("updated_at", { ascending: false }).limit(500);
  if (p("corretor")) q = q.eq("corretor_id", p("corretor"));
  if (p("tipo")) q = q.eq("tipo", p("tipo"));
  const { data: rows } = await q;
  const negocios = (rows ?? []) as NegocioJoin[];
  const nomes = Object.fromEntries(equipe.map((e) => [e.id, e.nome]));
  const agora = Date.now();

  const cartoes: CartaoNegocio[] = negocios.map((n) => ({
    id: n.id,
    titulo: n.titulo,
    etapa_id: n.etapa_id,
    valor: n.valor,
    contato: n.contatos?.nome ?? null,
    imovel: n.imoveis ? `${n.imoveis.codigo ? `${n.imoveis.codigo} · ` : ""}${n.imoveis.titulo}` : null,
    corretor: n.corretor_id ? nomes[n.corretor_id] ?? null : null,
    previsao: n.previsao_fechamento,
    parado_dias: Math.floor((agora - new Date(n.updated_at).getTime()) / 86_400_000),
  }));
  const total = negocios.reduce((s, n) => s + (Number(n.valor) || 0), 0);
  const ponderado = negocios.reduce((s, n) => {
    const prob = opcoes.etapas.find((e) => e.id === n.etapa_id)?.probabilidade ?? 0;
    return s + ((Number(n.valor) || 0) * prob) / 100;
  }, 0);

  return (
    <>
      <Cabecalho
        titulo="Funil de vendas"
        subtitulo={
          status === "aberto"
            ? `${negocios.length} negócio(s) em andamento · ${moedaCompacta(total)} no funil · ${moedaCompacta(ponderado)} de previsão ponderada`
            : `${negocios.length} negócio(s) ${status === "ganho" ? "ganhos" : "perdidos"} · ${moedaCompacta(total)}`
        }
        acoes={
          <Janela titulo="Novo negócio" botao={<><Plus size={16} /> Novo negócio</>}>
            <NegocioForm etapas={opcoes.etapas} equipe={equipe} contatos={opcoes.contatos} imoveis={opcoes.imoveis} abrirAoCriar />
          </Janela>
        }
      />
      <form className="mb-4 flex flex-wrap gap-2">
        <div className="flex rounded-xl bg-white p-1 shadow-sm">
          {(["aberto", "ganho", "perdido"] as const).map((s) => (
            <Link
              key={s}
              href={`/funil?status=${s}`}
              className={`rounded-lg px-3 py-1.5 text-sm ${status === s ? "bg-verde-900 text-white" : "text-grafite/70 hover:bg-verde-50"}`}
            >
              {ROTULOS.statusNegocio[s]}
            </Link>
          ))}
        </div>
        <input type="hidden" name="status" value={status} />
        <SelectAuto name="corretor" defaultValue={p("corretor")} className="campo w-auto">
          <option value="">Todos os corretores</option>
          {equipe.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nome}
            </option>
          ))}
        </SelectAuto>
        <SelectAuto name="tipo" defaultValue={p("tipo")} className="campo w-auto">
          <option value="">Venda e locação</option>
          <option value="venda">Venda</option>
          <option value="locacao">Locação</option>
        </SelectAuto>
      </form>

      {status === "aberto" ? (
        <Quadro etapas={opcoes.etapas} negocios={cartoes} />
      ) : (
        <div className="card overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>Negócio</th>
                <th>Cliente</th>
                <th>Valor</th>
                <th>Corretor</th>
                <th>Fechado em</th>
                {status === "perdido" && <th>Motivo</th>}
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {negocios.map((n) => (
                <tr key={n.id}>
                  <td>
                    <Link href={`/funil/${n.id}`} className="link">
                      {n.titulo}
                    </Link>
                  </td>
                  <td>{n.contatos?.nome ?? "—"}</td>
                  <td>{moeda(n.valor)}</td>
                  <td>{n.corretor_id ? nomes[n.corretor_id] : "—"}</td>
                  <td>{data(n.fechado_em)}</td>
                  {status === "perdido" && <td>{n.motivo_perda ?? "—"}</td>}
                  <td>
                    <Selo cor={corStatusNegocio[n.status]}>{ROTULOS.statusNegocio[n.status]}</Selo>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
