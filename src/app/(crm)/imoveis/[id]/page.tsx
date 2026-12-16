import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Plus, MapPin, Share2 } from "lucide-react";
import { getEquipe, getSessao } from "@/lib/auth";
import { getOpcoes } from "@/lib/opcoes";
import { BotaoConfirmar, Janela } from "@/components/client";
import { Cabecalho, Dado, Secao, Selo, corStatusImovel, corStatusNegocio } from "@/components/ui";
import { ListaAtividades } from "@/components/historico";
import { ROTULOS, linkWhatsapp, moeda, numero } from "@/lib/format";
import type { Atividade, Contato, Imovel, Negocio } from "@/lib/types";
import { ImovelForm } from "../imovel-form";
import { alterarStatusImovel, excluirImovel } from "../actions";
import { precoPrincipal } from "../card-imovel";
import { AtividadeForm } from "../../agenda/atividade-form";
import { NegocioForm } from "../../funil/negocio-form";
import { Galeria } from "./galeria";

export default async function ImovelPage({ params }: PageProps<"/imoveis/[id]">) {
  const { id } = await params;
  const { supabase } = await getSessao();
  const { data: i } = await supabase.from("imoveis").select("*").eq("id", id).maybeSingle<Imovel>();
  if (!i) notFound();

  const [equipe, opcoes, props, negociosR, atividadesR, interessadosR, proprietarioR] = await Promise.all([
    getEquipe(),
    getOpcoes(),
    supabase.from("contatos").select("id,nome").eq("tipo", "proprietario").order("nome"),
    supabase.from("negocios").select("*").eq("imovel_id", id).order("created_at", { ascending: false }),
    supabase.from("atividades").select("*").eq("imovel_id", id).order("data_hora", { ascending: false }),
    supabase.from("contatos").select("id,nome,telefone,temperatura").eq("imovel_interesse_id", id),
    i.proprietario_id ? supabase.from("contatos").select("*").eq("id", i.proprietario_id).maybeSingle<Contato>() : Promise.resolve({ data: null }),
  ]);
  const nomes = Object.fromEntries(equipe.map((e) => [e.id, e.nome]));
  const negocios = (negociosR.data ?? []) as Negocio[];
  const proprietario = proprietarioR.data as Contato | null;
  // A lista de proprietários vem limitada pelo Supabase (1000 linhas): garante que o atual esteja nela,
  // senão salvar o formulário apagaria o proprietário.
  const proprietarios = (props.data ?? []).map((c) => ({ id: c.id as string, rotulo: c.nome as string }));
  if (proprietario && !proprietarios.some((p) => p.id === proprietario.id)) proprietarios.unshift({ id: proprietario.id, rotulo: proprietario.nome });
  const endereco = [i.endereco && `${i.endereco}${i.numero ? `, ${i.numero}` : ""}`, i.complemento, i.bairro, i.cidade && `${i.cidade}${i.uf ? `/${i.uf}` : ""}`]
    .filter(Boolean)
    .join(" · ");
  const mapa = endereco ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco.replaceAll(" · ", ", "))}` : null;
  const resumo = [
    `*${i.titulo}*`,
    i.codigo ? `Código: ${i.codigo}` : null,
    [i.bairro, i.cidade].filter(Boolean).join(", "),
    precoPrincipal(i),
    [i.area_util && `${numero(i.area_util)} m²`, i.quartos != null && `${i.quartos} quartos`, i.vagas != null && `${i.vagas} vagas`].filter(Boolean).join(" · "),
    "Essense Negócios Imobiliários",
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/imoveis" className="link">
          ← Imóveis
        </Link>
      </p>
      <Cabecalho
        titulo={i.titulo}
        subtitulo={
          <span className="flex flex-wrap items-center gap-2">
            <Selo cor={corStatusImovel[i.status]}>{ROTULOS.statusImovel[i.status]}</Selo>
            {i.codigo && <Selo>Cód. {i.codigo}</Selo>}
            {i.origem === "kenlo" && <Selo cor="cobre">Importado do Kenlo</Selo>}
            <span>
              {i.tipo} · {ROTULOS.finalidade[i.finalidade]}
            </span>
          </span>
        }
        acoes={
          <>
            <a href={linkWhatsapp("", resumo) ?? `https://wa.me/?text=${encodeURIComponent(resumo)}`} target="_blank" rel="noreferrer" className="btn-cobre">
              <Share2 size={16} /> Enviar por WhatsApp
            </a>
            <Janela titulo="Editar imóvel" largura="max-w-4xl" classeBotao="btn-secundario" botao={<><Pencil size={16} /> Editar</>}>
              <ImovelForm imovel={i} equipe={equipe} proprietarios={proprietarios} />
            </Janela>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Galeria fotos={i.fotos ?? []} titulo={i.titulo} />

          <Secao titulo="Descrição">
            {i.descricao ? <p className="text-sm leading-relaxed whitespace-pre-line">{i.descricao}</p> : <p className="text-sm text-grafite/50">Sem descrição.</p>}
            {i.caracteristicas?.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {i.caracteristicas.map((c) => (
                  <Selo key={c} cor="verde">
                    {c}
                  </Selo>
                ))}
              </div>
            )}
          </Secao>

          {i.observacoes_internas && (
            <Secao titulo="Anotações internas">
              <p className="text-sm leading-relaxed whitespace-pre-line">{i.observacoes_internas}</p>
              <p className="mt-3 text-xs text-grafite/50">Só a equipe vê. Não aparece no site nem nos portais.</p>
            </Secao>
          )}

          <Secao
            titulo="Negócios com este imóvel"
            acoes={
              <Janela titulo="Novo negócio" classeBotao="btn-primario btn-sm" botao={<><Plus size={14} /> Negócio</>}>
                <NegocioForm etapas={opcoes.etapas} equipe={equipe} contatos={opcoes.contatos} imoveis={opcoes.imoveis} imovelFixo={i.id} />
              </Janela>
            }
          >
            {negocios.length === 0 ? (
              <p className="text-sm text-grafite/50">Nenhum negócio ainda.</p>
            ) : (
              <ul className="divide-y divide-black/5">
                {negocios.map((n) => (
                  <li key={n.id} className="flex items-center justify-between py-2.5">
                    <Link href={`/funil/${n.id}`} className="link">
                      {n.titulo}
                    </Link>
                    <Selo cor={corStatusNegocio[n.status]}>{ROTULOS.statusNegocio[n.status]}</Selo>
                  </li>
                ))}
              </ul>
            )}
          </Secao>

          <Secao
            titulo="Visitas e atividades"
            acoes={
              <Janela titulo="Agendar visita" classeBotao="btn-primario btn-sm" botao={<><Plus size={14} /> Agendar visita</>}>
                <AtividadeForm equipe={equipe} contatos={opcoes.contatos} imovelFixo={i.id} />
              </Janela>
            }
          >
            <ListaAtividades itens={(atividadesR.data ?? []) as Atividade[]} nomes={nomes} />
          </Secao>
        </div>

        <div className="space-y-6">
          <Secao titulo="Valores">
            <dl className="grid grid-cols-2 gap-4">
              <Dado rotulo="Venda">{i.valor_venda ? moeda(i.valor_venda) : null}</Dado>
              <Dado rotulo="Aluguel">{i.valor_locacao ? `${moeda(i.valor_locacao)}/mês` : null}</Dado>
              <Dado rotulo="Condomínio">{i.condominio ? moeda(i.condominio) : null}</Dado>
              <Dado rotulo="IPTU">{i.iptu ? moeda(i.iptu) : null}</Dado>
              {i.valor_venda && i.area_util ? <Dado rotulo="Valor do m²">{moeda(i.valor_venda / i.area_util)}</Dado> : null}
            </dl>
          </Secao>
          <Secao titulo="Características">
            <dl className="grid grid-cols-3 gap-4">
              <Dado rotulo="Área útil">{i.area_util ? `${numero(i.area_util)} m²` : null}</Dado>
              <Dado rotulo="Área total">{i.area_total ? `${numero(i.area_total)} m²` : null}</Dado>
              <Dado rotulo="Quartos">{i.quartos}</Dado>
              <Dado rotulo="Suítes">{i.suites}</Dado>
              <Dado rotulo="Banheiros">{i.banheiros}</Dado>
              <Dado rotulo="Vagas">{i.vagas}</Dado>
            </dl>
          </Secao>
          <Secao titulo="Localização">
            <p className="text-sm">{endereco || "Endereço não informado."}</p>
            {i.cep && <p className="mt-1 text-xs text-grafite/50">CEP {i.cep}</p>}
            {mapa && (
              <a href={mapa} target="_blank" rel="noreferrer" className="btn-secundario btn-sm mt-3">
                <MapPin size={14} /> Ver no mapa
              </a>
            )}
          </Secao>
          <Secao titulo="Responsáveis">
            <dl className="grid grid-cols-1 gap-4">
              <Dado rotulo="Corretor captador">{i.corretor_id ? nomes[i.corretor_id] : null}</Dado>
              <Dado rotulo="Proprietário">
                {proprietario ? (
                  <Link href={`/contatos/${proprietario.id}`} className="link">
                    {proprietario.nome}
                  </Link>
                ) : null}
              </Dado>
              <Dado rotulo="Leads interessados">
                {(interessadosR.data ?? []).length === 0
                  ? null
                  : (interessadosR.data ?? []).map((c) => (
                      <Link key={c.id} href={`/contatos/${c.id}`} className="link mr-2 block">
                        {c.nome}
                      </Link>
                    ))}
              </Dado>
            </dl>
          </Secao>
          <Secao titulo="Alterar status">
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(ROTULOS.statusImovel) as Imovel["status"][]).map((s) => (
                <form key={s} action={alterarStatusImovel}>
                  <input type="hidden" name="id" value={i.id} />
                  <input type="hidden" name="status" value={s} />
                  <button className={`w-full btn-sm ${i.status === s ? "btn-primario" : "btn-secundario"}`}>{ROTULOS.statusImovel[s]}</button>
                </form>
              ))}
            </div>
          </Secao>
          <form action={excluirImovel}>
            <input type="hidden" name="id" value={i.id} />
            <BotaoConfirmar mensagem="Excluir este imóvel definitivamente?">Excluir imóvel</BotaoConfirmar>
          </form>
        </div>
      </div>
    </>
  );
}
