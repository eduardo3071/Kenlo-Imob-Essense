import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Plus, Trophy, XCircle, RotateCcw, FileSignature } from "lucide-react";
import { getEquipe, getSessao } from "@/lib/auth";
import { getOpcoes } from "@/lib/opcoes";
import { BotaoConfirmar, Janela, BotaoEnviar } from "@/components/client";
import { Cabecalho, Campo, Dado, Secao, Selo, corStatusNegocio, corStatusProposta } from "@/components/ui";
import { Historico, ListaAtividades } from "@/components/historico";
import { ROTULOS, data, dataHora, linkWhatsapp, moeda } from "@/lib/format";
import type { Atividade, Contato, Imovel, Interacao, Negocio, Proposta } from "@/lib/types";
import { NegocioForm } from "../negocio-form";
import { excluirNegocio, finalizarNegocio, moverNegocioForm } from "../actions";
import { AtividadeForm } from "../../agenda/atividade-form";
import { PropostaForm } from "../../propostas/proposta-form";
import { alterarStatusProposta } from "../../propostas/actions";
import { ContratoForm } from "../../contratos/contrato-form";

export default async function NegocioPage({ params }: PageProps<"/funil/[id]">) {
  const { id } = await params;
  const { supabase } = await getSessao();
  const { data: n } = await supabase.from("negocios").select("*").eq("id", id).maybeSingle<Negocio>();
  if (!n) notFound();

  const [equipe, opcoes, contatoR, imovelR, atividadesR, interacoesR, propostasR, contratosR] = await Promise.all([
    getEquipe(),
    getOpcoes(),
    n.contato_id ? supabase.from("contatos").select("*").eq("id", n.contato_id).maybeSingle<Contato>() : Promise.resolve({ data: null }),
    n.imovel_id ? supabase.from("imoveis").select("*").eq("id", n.imovel_id).maybeSingle<Imovel>() : Promise.resolve({ data: null }),
    supabase.from("atividades").select("*").eq("negocio_id", id).order("data_hora", { ascending: false }),
    supabase.from("interacoes").select("*").eq("negocio_id", id).order("created_at", { ascending: false }),
    supabase.from("propostas").select("*").eq("negocio_id", id).order("created_at", { ascending: false }),
    supabase.from("contratos").select("id,numero,status").eq("negocio_id", id),
  ]);
  const contato = contatoR.data as Contato | null;
  const imovel = imovelR.data as Imovel | null;
  const propostas = (propostasR.data ?? []) as Proposta[];
  const nomes = Object.fromEntries(equipe.map((e) => [e.id, e.nome]));
  const etapaAtual = opcoes.etapas.findIndex((e) => e.id === n.etapa_id);
  const aceita = propostas.find((p) => p.status === "aceita");
  const wa = contato ? linkWhatsapp(contato.whatsapp ?? contato.telefone, `Olá ${contato.nome.split(" ")[0]}, tudo bem? Aqui é da Essense Imóveis.`) : null;

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/funil" className="link">
          ← Funil de vendas
        </Link>
      </p>
      <Cabecalho
        titulo={n.titulo}
        subtitulo={
          <span className="flex flex-wrap items-center gap-2">
            <Selo cor={corStatusNegocio[n.status]}>{ROTULOS.statusNegocio[n.status]}</Selo>
            <span>
              {n.tipo === "venda" ? "Venda" : "Locação"} · {moeda(n.valor)} · criado em {data(n.created_at)}
            </span>
          </span>
        }
        acoes={
          <>
            {n.status === "aberto" ? (
              <>
                <form action={finalizarNegocio}>
                  <input type="hidden" name="id" value={n.id} />
                  <input type="hidden" name="status" value="ganho" />
                  <button className="btn-primario">
                    <Trophy size={16} /> Marcar como ganho
                  </button>
                </form>
                <Janela titulo="Marcar negócio como perdido" classeBotao="btn-perigo" botao={<><XCircle size={16} /> Perdido</>} largura="max-w-md">
                  <form action={finalizarNegocio} className="space-y-4">
                    <input type="hidden" name="id" value={n.id} />
                    <input type="hidden" name="status" value="perdido" />
                    <Campo rotulo="Motivo da perda">
                      <select name="motivo_perda" className="campo">
                        <option>Preço acima do orçamento</option>
                        <option>Comprou com outra imobiliária</option>
                        <option>Desistiu da compra / locação</option>
                        <option>Crédito / financiamento negado</option>
                        <option>Não encontrou imóvel adequado</option>
                        <option>Sem retorno do cliente</option>
                        <option>Proprietário desistiu</option>
                        <option>Outro</option>
                      </select>
                    </Campo>
                    <div className="flex justify-end">
                      <BotaoEnviar className="btn-perigo">Confirmar perda</BotaoEnviar>
                    </div>
                  </form>
                </Janela>
              </>
            ) : (
              <form action={finalizarNegocio}>
                <input type="hidden" name="id" value={n.id} />
                <input type="hidden" name="status" value="aberto" />
                <button className="btn-secundario">
                  <RotateCcw size={16} /> Reabrir
                </button>
              </form>
            )}
            <Janela titulo="Editar negócio" classeBotao="btn-secundario" botao={<><Pencil size={16} /> Editar</>}>
              <NegocioForm negocio={n} etapas={opcoes.etapas} equipe={equipe} contatos={opcoes.contatos} imoveis={opcoes.imoveis} />
            </Janela>
          </>
        }
      />

      {n.status === "aberto" && (
        <div className="card mb-6 flex overflow-x-auto p-2">
          {opcoes.etapas.map((e, idx) => (
            <form key={e.id} action={moverNegocioForm} className="min-w-32 flex-1">
              <input type="hidden" name="id" value={n.id} />
              <input type="hidden" name="etapa_id" value={e.id} />
              <button
                className={`w-full rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                  idx === etapaAtual ? "bg-verde-900 text-white" : idx < etapaAtual ? "bg-verde-100 text-verde-900" : "text-grafite/50 hover:bg-verde-50"
                }`}
              >
                {e.nome}
              </button>
            </form>
          ))}
        </div>
      )}
      {n.status === "perdido" && n.motivo_perda && <p className="card mb-6 border-red-100 bg-red-50 p-4 text-sm text-red-800">Motivo da perda: {n.motivo_perda}</p>}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Secao
            titulo="Propostas"
            acoes={
              <Janela titulo="Registrar proposta" classeBotao="btn-primario btn-sm" botao={<><Plus size={14} /> Proposta</>}>
                <PropostaForm negocioFixo={n.id} valorSugerido={n.valor} />
              </Janela>
            }
          >
            {propostas.length === 0 ? (
              <p className="text-sm text-grafite/50">Nenhuma proposta registrada.</p>
            ) : (
              <ul className="divide-y divide-black/5">
                {propostas.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-verde-900">{moeda(p.valor)}</p>
                      <p className="text-xs text-grafite/55">
                        {p.forma_pagamento ?? "Forma de pagamento não informada"} · {dataHora(p.created_at)}
                        {p.validade ? ` · válida até ${data(p.validade)}` : ""}
                      </p>
                      {p.condicoes && <p className="mt-1 text-xs whitespace-pre-line">{p.condicoes}</p>}
                    </div>
                    <Selo cor={corStatusProposta[p.status]}>{ROTULOS.statusProposta[p.status]}</Selo>
                    {p.status !== "aceita" && p.status !== "recusada" && (
                      <div className="flex gap-1">
                        {(["contraproposta", "aceita", "recusada"] as const).map((s) => (
                          <form key={s} action={alterarStatusProposta}>
                            <input type="hidden" name="id" value={p.id} />
                            <input type="hidden" name="status" value={s} />
                            <button className="btn-secundario btn-sm">{ROTULOS.statusProposta[s]}</button>
                          </form>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Secao>

          <Secao
            titulo="Atividades"
            acoes={
              <Janela titulo="Agendar atividade" classeBotao="btn-primario btn-sm" botao={<><Plus size={14} /> Agendar</>}>
                <AtividadeForm equipe={equipe} imoveis={opcoes.imoveis} contatoFixo={n.contato_id} negocioFixo={n.id} imovelFixo={n.imovel_id} />
              </Janela>
            }
          >
            <ListaAtividades itens={(atividadesR.data ?? []) as Atividade[]} nomes={nomes} />
          </Secao>

          <Secao titulo="Histórico do negócio">
            <Historico itens={(interacoesR.data ?? []) as Interacao[]} nomes={nomes} contatoId={n.contato_id} negocioId={n.id} />
          </Secao>
        </div>

        <div className="space-y-6">
          <Secao titulo="Cliente">
            {contato ? (
              <>
                <Link href={`/contatos/${contato.id}`} className="link text-base">
                  {contato.nome}
                </Link>
                <dl className="mt-3 grid gap-3">
                  <Dado rotulo="Telefone">{contato.telefone}</Dado>
                  <Dado rotulo="E-mail">{contato.email}</Dado>
                </dl>
                {wa && (
                  <a href={wa} target="_blank" rel="noreferrer" className="btn-cobre btn-sm mt-3">
                    WhatsApp
                  </a>
                )}
              </>
            ) : (
              <p className="text-sm text-grafite/50">Nenhum cliente vinculado.</p>
            )}
          </Secao>
          <Secao titulo="Imóvel">
            {imovel ? (
              <Link href={`/imoveis/${imovel.id}`} className="group block">
                {imovel.fotos?.[0] && <img src={imovel.fotos[0]} alt="" className="mb-3 aspect-video w-full rounded-xl object-cover" />}
                <p className="link">{imovel.titulo}</p>
                <p className="text-xs text-grafite/55">
                  {imovel.codigo} · {[imovel.bairro, imovel.cidade].filter(Boolean).join(", ")}
                </p>
              </Link>
            ) : (
              <p className="text-sm text-grafite/50">Nenhum imóvel vinculado.</p>
            )}
          </Secao>
          <Secao titulo="Detalhes">
            <dl className="grid grid-cols-2 gap-4">
              <Dado rotulo="Corretor">{n.corretor_id ? nomes[n.corretor_id] : null}</Dado>
              <Dado rotulo="Previsão">{n.previsao_fechamento ? data(n.previsao_fechamento) : null}</Dado>
              <Dado rotulo="Etapa">{etapaAtual >= 0 ? opcoes.etapas[etapaAtual].nome : null}</Dado>
              <Dado rotulo="Fechado em">{n.fechado_em ? data(n.fechado_em) : null}</Dado>
            </dl>
            {n.observacoes && <p className="mt-4 rounded-xl bg-fundo p-3 text-sm whitespace-pre-line">{n.observacoes}</p>}
          </Secao>
          <Secao
            titulo="Contrato"
            acoes={
              <Janela titulo="Gerar contrato" largura="max-w-4xl" classeBotao="btn-primario btn-sm" botao={<><FileSignature size={14} /> Gerar</>}>
                <ContratoForm
                  equipe={equipe}
                  contatos={opcoes.contatos}
                  imoveis={opcoes.imoveis}
                  padrao={{
                    negocio_id: n.id,
                    tipo: n.tipo,
                    imovel_id: n.imovel_id,
                    cliente_id: n.contato_id,
                    proprietario_id: imovel?.proprietario_id ?? null,
                    corretor_id: n.corretor_id,
                    valor: aceita?.valor ?? n.valor ?? 0,
                    comissao_percentual: n.tipo === "locacao" ? 100 : 6,
                  }}
                />
              </Janela>
            }
          >
            {(contratosR.data ?? []).length === 0 ? (
              <p className="text-sm text-grafite/50">Nenhum contrato gerado.</p>
            ) : (
              (contratosR.data ?? []).map((c) => (
                <Link key={c.id} href={`/contratos/${c.id}`} className="link block">
                  {c.numero} · {ROTULOS.statusContrato[c.status as keyof typeof ROTULOS.statusContrato]}
                </Link>
              ))
            )}
          </Secao>
          <form action={excluirNegocio}>
            <input type="hidden" name="id" value={n.id} />
            <BotaoConfirmar mensagem="Excluir este negócio?">Excluir negócio</BotaoConfirmar>
          </form>
        </div>
      </div>
    </>
  );
}
