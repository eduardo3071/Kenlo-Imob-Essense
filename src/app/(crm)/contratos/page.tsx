import Link from "next/link";
import { Plus } from "lucide-react";
import { getEquipe, getSessao } from "@/lib/auth";
import { getOpcoes } from "@/lib/opcoes";
import { Janela, SelectAuto } from "@/components/client";
import { Cabecalho, Indicador, Selo, Vazio, corStatusContrato } from "@/components/ui";
import { ROTULOS, data, moeda, moedaCompacta } from "@/lib/format";
import type { Contrato } from "@/lib/types";
import { ContratoForm } from "./contrato-form";

export const metadata = { title: "Contratos" };

type Linha = Contrato & { imoveis: { titulo: string; codigo: string | null } | null; cliente: { nome: string } | null };

export default async function ContratosPage({ searchParams }: PageProps<"/contratos">) {
  const sp = await searchParams;
  const p = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const { supabase } = await getSessao();
  const [equipe, opcoes] = await Promise.all([getEquipe(), getOpcoes()]);
  let q = supabase.from("contratos").select("*, imoveis(titulo,codigo), cliente:contatos!contratos_cliente_id_fkey(nome)").order("created_at", { ascending: false }).limit(300);
  if (p("status")) q = q.eq("status", p("status"));
  if (p("tipo")) q = q.eq("tipo", p("tipo"));
  const { data: rows, error } = await q;
  const lista = (rows ?? []) as Linha[];
  const nomes = Object.fromEntries(equipe.map((e) => [e.id, e.nome]));

  const ativos = lista.filter((c) => c.status !== "cancelado");
  const comissaoAReceber = ativos.filter((c) => !c.comissao_paga).reduce((s, c) => s + (Number(c.valor_comissao) || 0), 0);
  const comissaoRecebida = ativos.filter((c) => c.comissao_paga).reduce((s, c) => s + (Number(c.valor_comissao) || 0), 0);
  const hoje = new Date().toISOString().slice(0, 10);
  const em60 = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
  const vencendo = lista.filter((c) => c.tipo === "locacao" && c.status === "vigente" && c.fim_vigencia && c.fim_vigencia >= hoje && c.fim_vigencia <= em60);

  return (
    <>
      <Cabecalho
        titulo="Contratos"
        subtitulo="Contratos de compra e venda, locação e administração"
        acoes={
          <Janela titulo="Novo contrato" largura="max-w-4xl" botao={<><Plus size={16} /> Novo contrato</>}>
            <ContratoForm equipe={equipe} contatos={opcoes.contatos} imoveis={opcoes.imoveis} />
          </Janela>
        }
      />
      {error && <p className="card mb-4 bg-red-50 p-3 text-sm text-red-700">{error.message}</p>}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador rotulo="Contratos ativos" valor={ativos.filter((c) => ["assinado", "vigente"].includes(c.status)).length} />
        <Indicador rotulo="Comissão a receber" valor={moedaCompacta(comissaoAReceber)} />
        <Indicador rotulo="Comissão recebida" valor={moedaCompacta(comissaoRecebida)} />
        <Indicador rotulo="Locações vencendo (60 dias)" valor={vencendo.length} />
      </div>
      <form className="mb-4 flex gap-2">
        <SelectAuto name="tipo" defaultValue={p("tipo")} className="campo w-auto">
          <option value="">Todos os tipos</option>
          {Object.entries(ROTULOS.tipoContrato).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </SelectAuto>
        <SelectAuto name="status" defaultValue={p("status")} className="campo w-auto">
          <option value="">Todos os status</option>
          {Object.entries(ROTULOS.statusContrato).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </SelectAuto>
      </form>
      {lista.length === 0 ? (
        <Vazio titulo="Nenhum contrato" texto="Gere contratos a partir de um negócio ganho no funil ou pelo botão acima." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>Número</th>
                <th>Tipo</th>
                <th>Imóvel</th>
                <th>Cliente</th>
                <th>Valor</th>
                <th>Comissão</th>
                <th>Corretor</th>
                <th>Assinatura</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/contratos/${c.id}`} className="link font-mono text-xs">
                      {c.numero ?? "s/n"}
                    </Link>
                  </td>
                  <td>{ROTULOS.tipoContrato[c.tipo]}</td>
                  <td>{c.imoveis ? `${c.imoveis.codigo ?? ""} ${c.imoveis.titulo}` : "—"}</td>
                  <td>{c.cliente?.nome ?? "—"}</td>
                  <td className="whitespace-nowrap">{moeda(c.valor)}</td>
                  <td className="whitespace-nowrap">
                    {moeda(c.valor_comissao)} {c.comissao_paga ? <Selo cor="verde">paga</Selo> : null}
                  </td>
                  <td>{c.corretor_id ? nomes[c.corretor_id] : "—"}</td>
                  <td>{data(c.data_assinatura)}</td>
                  <td>
                    <Selo cor={corStatusContrato[c.status]}>{ROTULOS.statusContrato[c.status]}</Selo>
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
