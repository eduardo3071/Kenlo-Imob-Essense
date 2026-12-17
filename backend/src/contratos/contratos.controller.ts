import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { existe, falhou } from "../comum/erro";
import { type Sessao, SessaoAtual } from "../comum/sessao";
import type { Contrato } from "../comum/tipos";
import { type Corpo, inteiro, marcado, parseNumero, texto } from "../comum/util";

function dadosContrato(f: Corpo, userId: string) {
  const valor = parseNumero(f.valor) ?? 0;
  const pct = parseNumero(f.comissao_percentual);
  const comissaoInformada = parseNumero(f.valor_comissao);
  return {
    numero: texto(f.numero),
    tipo: (texto(f.tipo) ?? "venda") as "venda",
    negocio_id: texto(f.negocio_id),
    imovel_id: texto(f.imovel_id),
    cliente_id: texto(f.cliente_id),
    proprietario_id: texto(f.proprietario_id),
    corretor_id: texto(f.corretor_id) ?? userId,
    valor,
    comissao_percentual: pct,
    valor_comissao: comissaoInformada ?? (pct != null ? Math.round(valor * pct) / 100 : null),
    comissao_paga: marcado(f.comissao_paga),
    data_assinatura: texto(f.data_assinatura),
    inicio_vigencia: texto(f.inicio_vigencia),
    fim_vigencia: texto(f.fim_vigencia),
    dia_vencimento: inteiro(f.dia_vencimento),
    indice_reajuste: texto(f.indice_reajuste),
    status: (texto(f.status) ?? "rascunho") as "rascunho",
    observacoes: texto(f.observacoes),
  };
}

@ApiTags("Contratos")
@ApiBearerAuth()
@Controller("contratos")
export class ContratosController {
  @Get()
  async listar(@SessaoAtual() { db }: Sessao, @Query() p: Record<string, string>) {
    let q = db
      .from("contratos")
      .select("*, imoveis(titulo,codigo), cliente:contatos!contratos_cliente_id_fkey(nome)")
      .order("created_at", { ascending: false })
      .limit(300);
    if (p.status) q = q.eq("status", p.status);
    if (p.tipo) q = q.eq("tipo", p.tipo);
    const { data, error } = await q;
    return { contratos: data ?? [], erro: error?.message ?? null };
  }

  @Get(":id")
  async ficha(@SessaoAtual() { db }: Sessao, @Param("id") id: string) {
    const { data } = await db.from("contratos").select("*").eq("id", id).maybeSingle<Contrato>();
    const c = existe(data, "Contrato");
    const [cliente, proprietario, imovel] = await Promise.all([
      c.cliente_id ? db.from("contatos").select("*").eq("id", c.cliente_id).maybeSingle() : Promise.resolve({ data: null }),
      c.proprietario_id ? db.from("contatos").select("*").eq("id", c.proprietario_id).maybeSingle() : Promise.resolve({ data: null }),
      c.imovel_id ? db.from("imoveis").select("*").eq("id", c.imovel_id).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    return { contrato: c, cliente: cliente.data, proprietario: proprietario.data, imovel: imovel.data };
  }

  @Post()
  async criar(@SessaoAtual() { db, user }: Sessao, @Body() f: Corpo) {
    const dados = dadosContrato(f, user.id);
    if (!dados.numero) {
      const { count } = await db.from("contratos").select("id", { count: "exact", head: true });
      dados.numero = `ESS-${new Date().getFullYear()}-${String((count ?? 0) + 1).padStart(4, "0")}`;
    }
    const { data, error } = await db.from("contratos").insert(dados).select("id").single();
    falhou(error);
    if (dados.negocio_id)
      await db.from("interacoes").insert({ negocio_id: dados.negocio_id, contato_id: dados.cliente_id, autor_id: user.id, tipo: "contrato", texto: `Contrato ${dados.numero} gerado.` });
    return { id: data!.id as string };
  }

  @Patch(":id")
  async atualizar(@SessaoAtual() { db, user }: Sessao, @Param("id") id: string, @Body() f: Corpo) {
    const { error } = await db.from("contratos").update(dadosContrato(f, user.id)).eq("id", id);
    falhou(error);
    return { id };
  }

  /** Status e/ou comissão paga. */
  @Patch(":id/status")
  async status(@SessaoAtual() { db }: Sessao, @Param("id") id: string, @Body() f: Corpo) {
    const campos: Record<string, unknown> = {};
    if (f.status) campos.status = String(f.status);
    if (f.comissao_paga != null && f.comissao_paga !== "") campos.comissao_paga = marcado(f.comissao_paga);
    const { error } = await db.from("contratos").update(campos).eq("id", id);
    falhou(error);
    return { id };
  }

  @Delete(":id")
  async excluir(@SessaoAtual() { db }: Sessao, @Param("id") id: string) {
    const { error } = await db.from("contratos").delete().eq("id", id);
    falhou(error);
    return { id };
  }
}
