import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { getEquipe, getSessao } from "@/lib/auth";
import { getOpcoes } from "@/lib/opcoes";
import { BotaoConfirmar, Janela } from "@/components/client";
import { Cabecalho, Selo, corStatusContrato } from "@/components/ui";
import { ROTULOS, data, moeda, numero } from "@/lib/format";
import type { Contato, Contrato, Imovel } from "@/lib/types";
import { ContratoForm } from "../contrato-form";
import { alterarStatusContrato, excluirContrato } from "../actions";
import { BotaoImprimir } from "./imprimir";

export default async function ContratoPage({ params }: PageProps<"/contratos/[id]">) {
  const { id } = await params;
  const { supabase } = await getSessao();
  const { data: c } = await supabase.from("contratos").select("*").eq("id", id).maybeSingle<Contrato>();
  if (!c) notFound();
  const [equipe, opcoes, cli, prop, imo] = await Promise.all([
    getEquipe(),
    getOpcoes(),
    c.cliente_id ? supabase.from("contatos").select("*").eq("id", c.cliente_id).maybeSingle<Contato>() : Promise.resolve({ data: null }),
    c.proprietario_id ? supabase.from("contatos").select("*").eq("id", c.proprietario_id).maybeSingle<Contato>() : Promise.resolve({ data: null }),
    c.imovel_id ? supabase.from("imoveis").select("*").eq("id", c.imovel_id).maybeSingle<Imovel>() : Promise.resolve({ data: null }),
  ]);
  const cliente = cli.data as Contato | null;
  const proprietario = prop.data as Contato | null;
  const imovel = imo.data as Imovel | null;
  const corretor = equipe.find((e) => e.id === c.corretor_id);
  const parte = (rotulo: string, p: Contato | null) => (
    <div>
      <p className="text-[0.6875rem] tracking-widest text-cobre-600 uppercase">{rotulo}</p>
      <p className="font-medium">{p?.nome ?? "_______________________________"}</p>
      <p className="text-sm text-grafite/70">CPF/CNPJ: {p?.cpf_cnpj ?? "________________"}</p>
      <p className="text-sm text-grafite/70">{[p?.telefone, p?.email].filter(Boolean).join(" · ")}</p>
    </div>
  );

  return (
    <>
      <div className="print:hidden">
        <p className="mb-2 text-sm">
          <Link href="/contratos" className="link">
            ← Contratos
          </Link>
        </p>
        <Cabecalho
          titulo={`Contrato ${c.numero ?? ""}`}
          subtitulo={
            <span className="flex items-center gap-2">
              <Selo cor={corStatusContrato[c.status]}>{ROTULOS.statusContrato[c.status]}</Selo>
              {ROTULOS.tipoContrato[c.tipo]}
              {c.negocio_id && (
                <Link href={`/funil/${c.negocio_id}`} className="link">
                  · ver negócio
                </Link>
              )}
            </span>
          }
          acoes={
            <>
              <BotaoImprimir />
              <Janela titulo="Editar contrato" largura="max-w-4xl" classeBotao="btn-secundario" botao={<><Pencil size={16} /> Editar</>}>
                <ContratoForm contrato={c} equipe={equipe} contatos={opcoes.contatos} imoveis={opcoes.imoveis} />
              </Janela>
            </>
          }
        />
        <div className="mb-6 flex flex-wrap gap-2">
          {(Object.keys(ROTULOS.statusContrato) as Contrato["status"][]).map((s) => (
            <form key={s} action={alterarStatusContrato}>
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="status" value={s} />
              <button className={`btn-sm ${c.status === s ? "btn-primario" : "btn-secundario"}`}>{ROTULOS.statusContrato[s]}</button>
            </form>
          ))}
          <form action={alterarStatusContrato} className="ml-auto">
            <input type="hidden" name="id" value={c.id} />
            <input type="hidden" name="comissao_paga" value={String(!c.comissao_paga)} />
            <button className={c.comissao_paga ? "btn-secundario btn-sm" : "btn-cobre btn-sm"}>
              {c.comissao_paga ? "Marcar comissão como pendente" : "Registrar recebimento da comissão"}
            </button>
          </form>
        </div>
      </div>

      {/* Documento para impressão / PDF */}
      <article className="card mx-auto max-w-4xl p-10 print:max-w-none print:border-0 print:p-0 print:shadow-none">
        <header className="mb-8 flex items-start justify-between border-b border-nevoa pb-6">
          <img src="/brand/logo-horizontal.png" alt="Essense Negócios Imobiliários" className="h-14 w-auto" />
          <div className="text-right text-sm">
            <p className="font-medium text-verde-900">{c.numero}</p>
            <p className="text-grafite/60">{ROTULOS.tipoContrato[c.tipo]}</p>
          </div>
        </header>
        <h2 className="mb-6 text-center text-xl font-medium tracking-wide text-verde-900 uppercase">
          {c.tipo === "venda" ? "Instrumento particular de compromisso de compra e venda" : c.tipo === "locacao" ? "Contrato de locação" : "Contrato de administração de imóvel"}
        </h2>
        <section className="mb-6 grid gap-6 sm:grid-cols-2">
          {parte(c.tipo === "venda" ? "Vendedor(a)" : "Locador(a) / Proprietário(a)", proprietario)}
          {parte(c.tipo === "venda" ? "Comprador(a)" : "Locatário(a)", cliente)}
        </section>
        <section className="mb-6 rounded-xl bg-fundo p-5">
          <p className="text-[0.6875rem] tracking-widest text-cobre-600 uppercase">Imóvel objeto</p>
          {imovel ? (
            <>
              <p className="font-medium">
                {imovel.titulo} {imovel.codigo ? `(cód. ${imovel.codigo})` : ""}
              </p>
              <p className="text-sm">
                {[imovel.endereco && `${imovel.endereco}${imovel.numero ? `, ${imovel.numero}` : ""}`, imovel.complemento, imovel.bairro, imovel.cidade && `${imovel.cidade}/${imovel.uf ?? ""}`, imovel.cep && `CEP ${imovel.cep}`]
                  .filter(Boolean)
                  .join(" — ")}
              </p>
              <p className="text-sm text-grafite/70">
                {imovel.tipo} · {imovel.area_util ? `${numero(imovel.area_util)} m² úteis` : ""} {imovel.quartos != null ? `· ${imovel.quartos} quartos` : ""}{" "}
                {imovel.vagas != null ? `· ${imovel.vagas} vagas` : ""}
              </p>
            </>
          ) : (
            <p>_______________________________________________</p>
          )}
        </section>
        <section className="mb-6 grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <p className="text-grafite/55">{c.tipo === "locacao" ? "Aluguel mensal" : "Valor"}</p>
            <p className="text-lg font-medium text-verde-900">{moeda(c.valor)}</p>
          </div>
          <div>
            <p className="text-grafite/55">Assinatura</p>
            <p>{data(c.data_assinatura)}</p>
          </div>
          <div>
            <p className="text-grafite/55">Vigência</p>
            <p>
              {data(c.inicio_vigencia)} a {data(c.fim_vigencia)}
            </p>
          </div>
          {c.tipo !== "venda" && (
            <>
              <div>
                <p className="text-grafite/55">Vencimento</p>
                <p>{c.dia_vencimento ? `Todo dia ${c.dia_vencimento}` : "—"}</p>
              </div>
              <div>
                <p className="text-grafite/55">Reajuste</p>
                <p>{c.indice_reajuste ?? "—"} (anual)</p>
              </div>
            </>
          )}
          <div>
            <p className="text-grafite/55">Intermediação</p>
            <p>
              {moeda(c.valor_comissao)} ({numero(c.comissao_percentual)}%)
            </p>
          </div>
        </section>
        {c.observacoes && (
          <section className="mb-6">
            <p className="mb-1 text-[0.6875rem] tracking-widest text-cobre-600 uppercase">Cláusulas e observações</p>
            <p className="text-sm whitespace-pre-line">{c.observacoes}</p>
          </section>
        )}
        <p className="mb-16 text-sm text-grafite/70">
          Intermediação: Essense Negócios Imobiliários{corretor ? `, por meio do(a) corretor(a) ${corretor.nome}${corretor.creci ? ` — CRECI ${corretor.creci}` : ""}` : ""}.
        </p>
        <section className="grid gap-12 text-center text-sm sm:grid-cols-2">
          {[proprietario?.nome ?? (c.tipo === "venda" ? "Vendedor(a)" : "Locador(a)"), cliente?.nome ?? (c.tipo === "venda" ? "Comprador(a)" : "Locatário(a)"), "Testemunha 1", "Testemunha 2"].map((n, k) => (
            <div key={k} className="border-t border-grafite/40 pt-2">
              {n}
            </div>
          ))}
        </section>
      </article>

      <form action={excluirContrato} className="mt-6 print:hidden">
        <input type="hidden" name="id" value={c.id} />
        <BotaoConfirmar mensagem="Excluir este contrato?">Excluir contrato</BotaoConfirmar>
      </form>
    </>
  );
}
