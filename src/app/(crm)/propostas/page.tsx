import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { getSessao } from "@/lib/auth";
import { Janela, SelectAuto } from "@/components/client";
import { Cabecalho, Selo, Vazio, corStatusProposta } from "@/components/ui";
import { ROTULOS, data, moeda } from "@/lib/format";
import type { Proposta } from "@/lib/types";
import { PropostaForm } from "./proposta-form";
import { alterarStatusProposta, excluirProposta } from "./actions";

export const metadata = { title: "Propostas" };

type Linha = Proposta & {
  negocios: { titulo: string } | null;
  contatos: { nome: string } | null;
  imoveis: { titulo: string; codigo: string | null; valor_venda: number | null } | null;
};

export default async function PropostasPage({ searchParams }: PageProps<"/propostas">) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "";
  const { supabase } = await getSessao();
  let q = supabase.from("propostas").select("*, negocios(titulo), contatos(nome), imoveis(titulo,codigo,valor_venda)").order("created_at", { ascending: false }).limit(300);
  if (status) q = q.eq("status", status);
  const [{ data: rows }, negs] = await Promise.all([q, supabase.from("negocios").select("id,titulo").eq("status", "aberto").order("titulo")]);
  const lista = (rows ?? []) as Linha[];

  return (
    <>
      <Cabecalho
        titulo="Propostas"
        subtitulo="Propostas de compra e locação enviadas aos proprietários"
        acoes={
          <Janela titulo="Registrar proposta" botao={<><Plus size={16} /> Nova proposta</>}>
            <PropostaForm negocios={(negs.data ?? []).map((n) => ({ id: n.id, rotulo: n.titulo }))} />
          </Janela>
        }
      />
      <form className="mb-4">
        <SelectAuto name="status" defaultValue={status} className="campo w-auto">
          <option value="">Todos os status</option>
          {Object.entries(ROTULOS.statusProposta).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </SelectAuto>
      </form>
      {lista.length === 0 ? (
        <Vazio titulo="Nenhuma proposta" texto="Registre propostas dentro de cada negócio do funil ou pelo botão acima." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>Data</th>
                <th>Negócio</th>
                <th>Cliente</th>
                <th>Imóvel</th>
                <th>Proposta</th>
                <th>Pedido</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {lista.map((p) => {
                const pedido = p.imoveis?.valor_venda;
                const desconto = pedido ? Math.round((1 - p.valor / pedido) * 100) : null;
                return (
                  <tr key={p.id}>
                    <td className="whitespace-nowrap">{data(p.created_at)}</td>
                    <td>
                      {p.negocio_id ? (
                        <Link href={`/funil/${p.negocio_id}`} className="link">
                          {p.negocios?.titulo ?? "Negócio"}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{p.contatos?.nome ?? "—"}</td>
                    <td>{p.imoveis ? `${p.imoveis.codigo ?? ""} ${p.imoveis.titulo}` : "—"}</td>
                    <td className="font-medium whitespace-nowrap">{moeda(p.valor)}</td>
                    <td className="whitespace-nowrap">
                      {pedido ? moeda(pedido) : "—"}
                      {desconto != null && desconto > 0 && <span className="ml-1 text-xs text-red-600">-{desconto}%</span>}
                    </td>
                    <td>
                      <form action={alterarStatusProposta} className="flex items-center gap-2">
                        <input type="hidden" name="id" value={p.id} />
                        <Selo cor={corStatusProposta[p.status]}>{ROTULOS.statusProposta[p.status]}</Selo>
                        <SelectAuto name="status" defaultValue="" className="campo w-auto py-1 text-xs">
                          <option value="" disabled>
                            Alterar…
                          </option>
                          {Object.entries(ROTULOS.statusProposta).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </SelectAuto>
                      </form>
                    </td>
                    <td>
                      <form action={excluirProposta}>
                        <input type="hidden" name="id" value={p.id} />
                        <button title="Excluir" className="p-1 text-grafite/30 hover:text-red-600">
                          <Trash2 size={15} />
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
