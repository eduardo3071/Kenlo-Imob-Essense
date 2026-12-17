import Link from "next/link";
import { Plus, RefreshCw, LayoutGrid, List } from "lucide-react";
import { getEquipe, getSessao } from "@/lib/auth";
import { api } from "@/lib/api";
import { Janela, SelectAuto } from "@/components/client";
import { Cabecalho, Selo, Vazio, corStatusImovel } from "@/components/ui";
import { ROTULOS, TIPOS_IMOVEL, limparBusca, numero } from "@/lib/format";
import type { Imovel } from "@/lib/types";
import { CardImovel, precoPrincipal } from "./card-imovel";
import { ImovelForm } from "./imovel-form";

export const metadata = { title: "Imóveis" };

export default async function ImoveisPage({ searchParams }: PageProps<"/imoveis">) {
  const sp = await searchParams;
  const p = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const { isAdmin } = await getSessao();
  const [equipe, r, proprietarios] = await Promise.all([
    getEquipe(),
    api<{ imoveis: Imovel[]; total: number; ultimaImportacao: { created_at: string; total: number | null } | null }>("/imoveis", {
      busca: {
        ordem: p("ordem"),
        q: limparBusca(p("q")),
        status: p("status"),
        finalidade: p("finalidade"),
        tipo: p("tipo"),
        quartos: p("quartos"),
        min: p("min"),
        max: p("max"),
        origem: p("origem"),
      },
    }),
    api<{ id: string; nome: string }[]>("/contatos/proprietarios"),
  ]);
  const ordem = p("ordem") || "recentes";
  const data = r.imoveis;
  const count = r.total;
  const props = { data: proprietarios };
  const ultima = { data: r.ultimaImportacao };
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
