import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { falhou } from "../comum/erro";
import { type Sessao, SessaoAtual } from "../comum/sessao";
import { type Corpo, moeda, parseNumero, STATUS_PROPOSTA, texto } from "../comum/util";

@ApiTags("Propostas")
@ApiBearerAuth()
@Controller("propostas")
export class PropostasController {
  @Get()
  async listar(@SessaoAtual() { db }: Sessao, @Query("status") status?: string) {
    let q = db.from("propostas").select("*, negocios(titulo), contatos(nome), imoveis(titulo,codigo,valor_venda)").order("created_at", { ascending: false }).limit(300);
    if (status) q = q.eq("status", status);
    const { data } = await q;
    return data ?? [];
  }

  private async dados(db: Sessao["db"], f: Corpo) {
    const negocio_id = texto(f.negocio_id);
    let contato_id = texto(f.contato_id);
    let imovel_id = texto(f.imovel_id);
    if (negocio_id && (!contato_id || !imovel_id)) {
      const { data: n } = await db.from("negocios").select("contato_id, imovel_id").eq("id", negocio_id).single();
      contato_id ??= n?.contato_id ?? null;
      imovel_id ??= n?.imovel_id ?? null;
    }
    return {
      negocio_id,
      contato_id,
      imovel_id,
      valor: parseNumero(f.valor) ?? 0,
      forma_pagamento: texto(f.forma_pagamento),
      condicoes: texto(f.condicoes),
      validade: texto(f.validade),
      status: (texto(f.status) ?? "enviada") as "enviada",
    };
  }

  @Post()
  async criar(@SessaoAtual() { db, user }: Sessao, @Body() f: Corpo) {
    const dados = await this.dados(db, f);
    const { data, error } = await db.from("propostas").insert({ ...dados, created_by: user.id }).select("id").single();
    falhou(error);
    if (dados.negocio_id || dados.contato_id)
      await db.from("interacoes").insert({ negocio_id: dados.negocio_id, contato_id: dados.contato_id, autor_id: user.id, tipo: "proposta", texto: `Proposta registrada: ${moeda(dados.valor)}` });
    return { id: data!.id as string, negocio_id: dados.negocio_id };
  }

  @Patch(":id")
  async atualizar(@SessaoAtual() { db }: Sessao, @Param("id") id: string, @Body() f: Corpo) {
    const dados = await this.dados(db, f);
    const { error } = await db.from("propostas").update(dados).eq("id", id);
    falhou(error);
    return { id, negocio_id: dados.negocio_id };
  }

  /** Muda o status; proposta aceita define o valor do negócio. */
  @Post(":id/status")
  async status(@SessaoAtual() { db, user }: Sessao, @Param("id") id: string, @Body() f: Corpo) {
    const status = String(f.status);
    const { data: p, error } = await db.from("propostas").update({ status }).eq("id", id).select("negocio_id, contato_id, valor").single();
    falhou(error);
    if (p && (p.negocio_id || p.contato_id)) {
      await db.from("interacoes").insert({
        negocio_id: p.negocio_id,
        contato_id: p.contato_id,
        autor_id: user.id,
        tipo: "proposta",
        texto: `Proposta de ${moeda(p.valor)} marcada como "${STATUS_PROPOSTA[status] ?? status}".`,
      });
      if (status === "aceita" && p.negocio_id) await db.from("negocios").update({ valor: p.valor }).eq("id", p.negocio_id);
    }
    return { id, negocio_id: (p?.negocio_id as string | null) ?? null };
  }

  @Delete(":id")
  async excluir(@SessaoAtual() { db }: Sessao, @Param("id") id: string) {
    const { data: p, error } = await db.from("propostas").delete().eq("id", id).select("negocio_id").maybeSingle();
    falhou(error);
    return { id, negocio_id: (p?.negocio_id as string | null) ?? null };
  }
}
