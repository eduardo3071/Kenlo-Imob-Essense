import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, MessageCircle, Phone, Pencil, Plus } from "lucide-react";
import { getEquipe } from "@/lib/auth";
import { apiFicha } from "@/lib/api";
import { getOpcoes } from "@/lib/opcoes";
import { BotaoConfirmar, Janela } from "@/components/client";
import { Cabecalho, Dado, Secao, Selo, corStatusNegocio, corTemperatura } from "@/components/ui";
import { Historico, ListaAtividades } from "@/components/historico";
import { ROTULOS, data, linkWhatsapp, moeda, moedaCompacta } from "@/lib/format";
import type { Atividade, Contato, Imovel, Interacao, Negocio } from "@/lib/types";
import { ContatoForm } from "../contato-form";
import { alterarTemperatura, excluirContato } from "../actions";
import { NegocioForm } from "../../funil/negocio-form";
import { AtividadeForm } from "../../agenda/atividade-form";
import { CardImovel } from "../../imoveis/card-imovel";

export default async function ContatoPage({ params }: PageProps<"/contatos/[id]">) {
  const { id } = await params;
  const [ficha, equipe, opcoes] = await Promise.all([
    apiFicha<{ contato: Contato; negocios: Negocio[]; atividades: Atividade[]; interacoes: Interacao[]; imoveisProprios: Imovel[]; compativeis: Imovel[] }>(
      `/contatos/${id}`,
    ),
    getEquipe(),
    getOpcoes(),
  ]);
  if (!ficha) notFound();
  const c = ficha.contato;
  const { negocios, compativeis } = ficha;
  const atividadesR = { data: ficha.atividades };
  const interacoesR = { data: ficha.interacoes };
  const propriosR = { data: ficha.imoveisProprios };
  const nomes = Object.fromEntries(equipe.map((e) => [e.id, e.nome]));
  const etapaNome = Object.fromEntries(opcoes.etapas.map((e) => [e.id, e.nome]));

  const wa = linkWhatsapp(c.whatsapp ?? c.telefone, `Olá ${c.nome.split(" ")[0]}, tudo bem? Aqui é da Essense Imóveis.`);

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/contatos" className="link">
          ← Leads e clientes
        </Link>
      </p>
      <Cabecalho
        titulo={c.nome}
        subtitulo={
          <span className="flex flex-wrap items-center gap-2">
            <Selo cor="verde">{ROTULOS.tipoContato[c.tipo]}</Selo>
            <Selo cor={corTemperatura[c.temperatura]}>{ROTULOS.temperatura[c.temperatura]}</Selo>
            {c.origem && <span>Origem: {c.origem}</span>}
            <span>· Cadastrado em {data(c.created_at)}</span>
          </span>
        }
        acoes={
          <>
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className="btn-cobre">
                <MessageCircle size={16} /> WhatsApp
              </a>
            )}
            {c.telefone && (
              <a href={`tel:${c.telefone}`} className="btn-secundario">
                <Phone size={16} /> Ligar
              </a>
            )}
            {c.email && (
              <a href={`mailto:${c.email}`} className="btn-secundario">
                <Mail size={16} /> E-mail
              </a>
            )}
            <Janela titulo="Editar contato" classeBotao="btn-secundario" botao={<><Pencil size={16} /> Editar</>}>
              <ContatoForm contato={c} equipe={equipe} imoveis={opcoes.imoveis.map((i) => ({ id: i.id, codigo: null, titulo: i.rotulo }))} />
            </Janela>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Secao
            titulo="Negócios"
            acoes={
              <Janela titulo="Novo negócio" classeBotao="btn-primario btn-sm" botao={<><Plus size={14} /> Negócio</>}>
                <NegocioForm etapas={opcoes.etapas} equipe={equipe} contatos={opcoes.contatos} imoveis={opcoes.imoveis} contatoFixo={c.id} />
              </Janela>
            }
          >
            {negocios.length === 0 ? (
              <p className="text-sm text-grafite/50">Nenhum negócio para este contato.</p>
            ) : (
              <ul className="divide-y divide-black/5">
                {negocios.map((n) => (
                  <li key={n.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <Link href={`/funil/${n.id}`} className="link">
                        {n.titulo}
                      </Link>
                      <p className="text-xs text-grafite/50">
                        {n.etapa_id ? etapaNome[n.etapa_id] : "—"} · {moeda(n.valor)}
                      </p>
                    </div>
                    <Selo cor={corStatusNegocio[n.status]}>{ROTULOS.statusNegocio[n.status]}</Selo>
                  </li>
                ))}
              </ul>
            )}
          </Secao>

          <Secao
            titulo="Atividades e visitas"
            acoes={
              <Janela titulo="Agendar atividade" classeBotao="btn-primario btn-sm" botao={<><Plus size={14} /> Agendar</>}>
                <AtividadeForm equipe={equipe} imoveis={opcoes.imoveis} contatoFixo={c.id} />
              </Janela>
            }
          >
            <ListaAtividades itens={(atividadesR.data ?? []) as Atividade[]} nomes={nomes} />
          </Secao>

          {c.interesse !== "venda_imovel" && (
            <Secao titulo="Imóveis compatíveis com o perfil">
              {compativeis.length === 0 ? (
                <p className="text-sm text-grafite/50">Nenhum imóvel disponível dentro do perfil. Ajuste orçamento, quartos ou bairros.</p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {compativeis.map((i) => (
                    <CardImovel key={i.id} imovel={i} compacto />
                  ))}
                </div>
              )}
            </Secao>
          )}

          {(propriosR.data ?? []).length > 0 && (
            <Secao titulo="Imóveis deste proprietário">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {((propriosR.data ?? []) as Imovel[]).map((i) => (
                  <CardImovel key={i.id} imovel={i} compacto />
                ))}
              </div>
            </Secao>
          )}

          <Secao titulo="Histórico">
            <Historico itens={(interacoesR.data ?? []) as Interacao[]} nomes={nomes} contatoId={c.id} />
          </Secao>
        </div>

        <div className="space-y-6">
          <Secao titulo="Dados do contato">
            <dl className="grid grid-cols-2 gap-4">
              <Dado rotulo="Telefone">{c.telefone}</Dado>
              <Dado rotulo="WhatsApp">{c.whatsapp}</Dado>
              <Dado rotulo="E-mail">{c.email}</Dado>
              <Dado rotulo="CPF / CNPJ">{c.cpf_cnpj}</Dado>
              <Dado rotulo="Profissão">{c.profissao}</Dado>
              <Dado rotulo="Nascimento">{c.data_nascimento ? data(c.data_nascimento) : null}</Dado>
              <Dado rotulo="Corretor">{c.corretor_id ? nomes[c.corretor_id] : null}</Dado>
            </dl>
          </Secao>
          <Secao titulo="Perfil de interesse">
            <dl className="grid grid-cols-2 gap-4">
              <Dado rotulo="Interesse">{ROTULOS.interesse[c.interesse]}</Dado>
              <Dado rotulo="Tipo de imóvel">{c.tipo_imovel_interesse}</Dado>
              <Dado rotulo="Orçamento">
                {c.orcamento_min || c.orcamento_max ? `${moedaCompacta(c.orcamento_min ?? 0)} a ${moedaCompacta(c.orcamento_max)}` : null}
              </Dado>
              <Dado rotulo="Quartos (mín.)">{c.quartos_min}</Dado>
              <Dado rotulo="Cidade">{c.cidade}</Dado>
              <Dado rotulo="Bairros">{c.bairros_interesse}</Dado>
            </dl>
            {c.observacoes && <p className="mt-4 rounded-xl bg-fundo p-3 text-sm whitespace-pre-line">{c.observacoes}</p>}
          </Secao>
          <Secao titulo="Temperatura do lead">
            <div className="flex gap-2">
              {(["frio", "morno", "quente"] as const).map((t) => (
                <form key={t} action={alterarTemperatura} className="flex-1">
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="temperatura" value={t} />
                  <button className={`w-full ${c.temperatura === t ? "btn-primario" : "btn-secundario"} btn-sm`}>{ROTULOS.temperatura[t]}</button>
                </form>
              ))}
            </div>
          </Secao>
          <form action={excluirContato}>
            <input type="hidden" name="id" value={c.id} />
            <BotaoConfirmar mensagem="Excluir este contato e todos os negócios e atividades ligados a ele?">Excluir contato</BotaoConfirmar>
          </form>
        </div>
      </div>
    </>
  );
}
