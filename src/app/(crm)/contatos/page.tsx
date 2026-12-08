import Link from "next/link";
import { Plus, MessageCircle } from "lucide-react";
import { getEquipe, getSessao } from "@/lib/auth";
import { Janela, SelectAuto } from "@/components/client";
import { Cabecalho, Selo, Vazio, corTemperatura } from "@/components/ui";
import { ORIGENS, ROTULOS, data, limparBusca, linkWhatsapp, moedaCompacta } from "@/lib/format";
import type { Contato } from "@/lib/types";
import { ContatoForm } from "./contato-form";

export const metadata = { title: "Leads e clientes" };

export default async function ContatosPage({ searchParams }: PageProps<"/contatos">) {
  const sp = await searchParams;
  const p = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const { supabase } = await getSessao();
  const equipe = await getEquipe();

  let q = supabase.from("contatos").select("*", { count: "exact" }).order("created_at", { ascending: false }).limit(300);
  const busca = limparBusca(p("q"));
  if (busca) q = q.or(`nome.ilike.%${busca}%,email.ilike.%${busca}%,telefone.ilike.%${busca}%,whatsapp.ilike.%${busca}%`);
  if (p("tipo")) q = q.eq("tipo", p("tipo"));
  if (p("temperatura")) q = q.eq("temperatura", p("temperatura"));
  if (p("origem")) q = q.eq("origem", p("origem"));
  if (p("corretor")) q = q.eq("corretor_id", p("corretor"));
  const { data: contatos, count } = await q;
  const lista = (contatos ?? []) as Contato[];
  const nomeCorretor = Object.fromEntries(equipe.map((e) => [e.id, e.nome]));
  const { data: imoveis } = await supabase.from("imoveis").select("id,codigo,titulo").eq("status", "disponivel").order("titulo").limit(500);

  return (
    <>
      <Cabecalho
        titulo="Leads e clientes"
        subtitulo={`${count ?? 0} contato(s) encontrados`}
        acoes={
          <Janela titulo="Novo contato" botao={<><Plus size={16} /> Novo contato</>}>
            <ContatoForm equipe={equipe} imoveis={imoveis ?? []} />
          </Janela>
        }
      />

      <form className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <input name="q" defaultValue={p("q")} placeholder="Nome, e-mail ou telefone" className="campo lg:col-span-2" />
        <SelectAuto name="tipo" defaultValue={p("tipo")} className="campo">
          <option value="">Todos os tipos</option>
          <option value="lead">Leads</option>
          <option value="cliente">Clientes</option>
          <option value="proprietario">Proprietários</option>
        </SelectAuto>
        <SelectAuto name="temperatura" defaultValue={p("temperatura")} className="campo">
          <option value="">Temperatura</option>
          <option value="quente">Quente</option>
          <option value="morno">Morno</option>
          <option value="frio">Frio</option>
        </SelectAuto>
        <SelectAuto name="origem" defaultValue={p("origem")} className="campo">
          <option value="">Todas as origens</option>
          {ORIGENS.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </SelectAuto>
        <SelectAuto name="corretor" defaultValue={p("corretor")} className="campo">
          <option value="">Todos os corretores</option>
          {equipe.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nome}
            </option>
          ))}
        </SelectAuto>
      </form>

      {lista.length === 0 ? (
        <Vazio titulo="Nenhum contato encontrado" texto="Cadastre um lead ou ajuste os filtros. Leads do site também chegam aqui automaticamente." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Tipo</th>
                <th>Temperatura</th>
                <th>Interesse</th>
                <th>Orçamento</th>
                <th>Origem</th>
                <th>Corretor</th>
                <th>Cadastro</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => {
                const wa = linkWhatsapp(c.whatsapp ?? c.telefone, `Olá ${c.nome.split(" ")[0]}, aqui é da Essense Imóveis!`);
                return (
                  <tr key={c.id}>
                    <td>
                      <Link href={`/contatos/${c.id}`} className="link">
                        {c.nome}
                      </Link>
                      <div className="text-xs text-grafite/50">{c.telefone ?? c.email ?? ""}</div>
                    </td>
                    <td>{ROTULOS.tipoContato[c.tipo]}</td>
                    <td>
                      <Selo cor={corTemperatura[c.temperatura]}>{ROTULOS.temperatura[c.temperatura]}</Selo>
                    </td>
                    <td>{ROTULOS.interesse[c.interesse]}</td>
                    <td className="whitespace-nowrap">{c.orcamento_max ? `até ${moedaCompacta(c.orcamento_max)}` : "—"}</td>
                    <td>{c.origem ?? "—"}</td>
                    <td>{(c.corretor_id && nomeCorretor[c.corretor_id]) || "—"}</td>
                    <td className="whitespace-nowrap">{data(c.created_at)}</td>
                    <td>
                      {wa && (
                        <a href={wa} target="_blank" rel="noreferrer" title="Abrir WhatsApp" className="text-verde-700 hover:text-verde-900">
                          <MessageCircle size={18} />
                        </a>
                      )}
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
