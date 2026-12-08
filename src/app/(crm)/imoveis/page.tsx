import Link from "next/link";
import { Plus, RefreshCw, LayoutGrid, List } from "lucide-react";
import { getEquipe, getSessao } from "@/lib/auth";
import { Janela, SelectAuto } from "@/components/client";
import { Cabecalho, Selo, Vazio, corStatusImovel } from "@/components/ui";
import { ROTULOS, TIPOS_IMOVEL, limparBusca, numero, parseNumero } from "@/lib/format";
import type { Imovel } from "@/lib/types";
import { CardImovel, precoPrincipal } from "./card-imovel";
import { ImovelForm } from "./imovel-form";

export const metadata = { title: "Imóveis" };

export default async function ImoveisPage({ searchParams }: PageProps<"/imoveis">) {
  const sp = await searchParams;
  const p = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const { supabase, isAdmin } = await getSessao();
  const equipe = await getEquipe();

  let q = supabase.from("imoveis").select("*", { count: "exact" }).limit(300);
  const ordem = p("ordem") || "recentes";
  if (ordem === "menor") q = q.order("valor_venda", { ascending: true, nullsFirst: false });
  else if (ordem === "maior") q = q.order("valor_venda", { ascending: false, nullsFirst: false });
  else q = q.order("destaque", { ascending: false }).order("updated_at", { ascending: false });

  const busca = limparBusca(p("q"));
  if (busca) q = q.or(`titulo.ilike.%${busca}%,codigo.ilike.%${busca}%,bairro.ilike.%${busca}%,cidade.ilike.%${busca}%,endereco.ilike.%${busca}%`);
  if (p("status")) q = q.eq("status", p("status"));
  else q = q.neq("status", "inativo");
  if (p("finalidade") === "venda") q = q.in("finalidade", ["venda", "venda_locacao"]);
  if (p("finalidade") === "locacao") q = q.in("finalidade", ["locacao", "venda_locacao"]);
  if (p("tipo")) q = q.eq("tipo", p("tipo"));
  if (p("quartos")) q = q.gte("quartos", Number(p("quartos")));
  const campoValor = p("finalidade") === "locacao" ? "valor_locacao" : "valor_venda";
  const vmin = parseNumero(p("min"));
  const vmax = parseNumero(p("max"));
  if (vmin) q = q.gte(campoValor, vmin);
  if (vmax) q = q.lte(campoValor, vmax);
  if (p("origem")) q = q.eq("origem", p("origem"));

  const [{ data, count }, props, ultima] = await Promise.all([
    q,
    supabase.from("contatos").select("id,nome").eq("tipo", "proprietario").order("nome"),
    supabase.from("importacoes").select("created_at,total").order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const imoveis = (data ?? []) as Imovel[];
  const modo = p("modo") === "lista" ? "lista" : "grade";
  const urlModo = (m: string) => `/imoveis?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, v]) => typeof v === "string")) as Record<string, string>, modo: m })}`;

  return (
    <>
      <Cabecalho
        titulo="Imóveis"
        subtitulo={
          <>
            {count ?? 0} imóvel(is){" "}
            {ultima.data && <>· última sincronização com o Kenlo em {new Date(ultima.data.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</>}
          </>
        }
        acoes={
          <>
            {isAdmin && (
              <Link href="/configuracoes#kenlo" className="btn-secundario">
                <RefreshCw size={16} /> Sincronizar Kenlo
              </Link>
            )}
            <Janela titulo="Cadastrar imóvel" largura="max-w-4xl" botao={<><Plus size={16} /> Novo imóvel</>}>
              <ImovelForm equipe={equipe} proprietarios={(props.data ?? []).map((c) => ({ id: c.id, rotulo: c.nome }))} />
            </Janela>
          </>
        }
      />

      <form className="card mb-4 grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-8">
        <input type="hidden" name="modo" value={modo} />
        <input name="q" defaultValue={p("q")} placeholder="Código, título, bairro…" className="campo lg:col-span-2" />
        <SelectAuto name="finalidade" defaultValue={p("finalidade")} className="campo">
          <option value="">Venda e locação</option>
          <option value="venda">Venda</option>
          <option value="locacao">Locação</option>
        </SelectAuto>
        <SelectAuto name="tipo" defaultValue={p("tipo")} className="campo">
          <option value="">Todos os tipos</option>
          {TIPOS_IMOVEL.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </SelectAuto>
        <SelectAuto name="status" defaultValue={p("status")} className="campo">
          <option value="">Ativos</option>
          {Object.entries(ROTULOS.statusImovel).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </SelectAuto>
        <SelectAuto name="quartos" defaultValue={p("quartos")} className="campo">
          <option value="">Quartos</option>
          {[1, 2, 3, 4].map((n) => (
            <option key={n} value={n}>
              {n}+ quartos
            </option>
          ))}
        </SelectAuto>
        <input name="min" defaultValue={p("min")} placeholder="Valor mín." inputMode="decimal" className="campo" />
        <input name="max" defaultValue={p("max")} placeholder="Valor máx." inputMode="decimal" className="campo" />
        <div className="flex items-center gap-2 sm:col-span-3 lg:col-span-8">
          <SelectAuto name="ordem" defaultValue={ordem} className="campo w-auto">
            <option value="recentes">Destaques e recentes</option>
            <option value="menor">Menor preço</option>
            <option value="maior">Maior preço</option>
          </SelectAuto>
          <SelectAuto name="origem" defaultValue={p("origem")} className="campo w-auto">
            <option value="">Todas as origens</option>
            <option value="kenlo">Importados do Kenlo</option>
            <option value="manual">Cadastrados no CRM</option>
          </SelectAuto>
          <button className="btn-primario">Filtrar</button>
          <div className="ml-auto flex gap-1">
            <Link href={urlModo("grade")} className={`rounded-lg p-2 ${modo === "grade" ? "bg-verde-100 text-verde-900" : "text-grafite/50"}`} title="Grade">
              <LayoutGrid size={18} />
            </Link>
            <Link href={urlModo("lista")} className={`rounded-lg p-2 ${modo === "lista" ? "bg-verde-100 text-verde-900" : "text-grafite/50"}`} title="Lista">
              <List size={18} />
            </Link>
          </div>
        </div>
      </form>

      {imoveis.length === 0 ? (
        <Vazio
          titulo="Nenhum imóvel encontrado"
          texto="Cadastre um imóvel ou importe a sua carteira do Kenlo em Configurações → Integração Kenlo."
        />
      ) : modo === "grade" ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {imoveis.map((i) => (
            <CardImovel key={i.id} imovel={i} />
          ))}
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>Código</th>
                <th>Imóvel</th>
                <th>Bairro</th>
                <th>Área</th>
                <th>Qtos</th>
                <th>Valor</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {imoveis.map((i) => (
                <tr key={i.id}>
                  <td className="font-mono text-xs">{i.codigo ?? "—"}</td>
                  <td>
                    <Link href={`/imoveis/${i.id}`} className="link">
                      {i.titulo}
                    </Link>
                    <div className="text-xs text-grafite/50">
                      {i.tipo} · {ROTULOS.finalidade[i.finalidade]}
                    </div>
                  </td>
                  <td>{i.bairro ?? "—"}</td>
                  <td>{i.area_util ? `${numero(i.area_util)} m²` : "—"}</td>
                  <td>{i.quartos ?? "—"}</td>
                  <td className="whitespace-nowrap">{precoPrincipal(i)}</td>
                  <td>
                    <Selo cor={corStatusImovel[i.status]}>{ROTULOS.statusImovel[i.status]}</Selo>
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
