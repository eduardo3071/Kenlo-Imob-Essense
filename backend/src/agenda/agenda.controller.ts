import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { falhou } from "../comum/erro";
import { type Sessao, SessaoAtual } from "../comum/sessao";
import { type Corpo, inteiro, localParaISO, marcado, texto } from "../comum/util";

function dadosAtividade(f: Corpo, userId: string) {
  return {
    tipo: (texto(f.tipo) ?? "tarefa") as "tarefa",
    titulo: texto(f.titulo) ?? "Atividade",
    descricao: texto(f.descricao),
    data_hora: localParaISO(f.data_hora) ?? new Date().toISOString(),
    duracao_min: inteiro(f.duracao_min) ?? 60,
    contato_id: texto(f.contato_id),
    imovel_id: texto(f.imovel_id),
    negocio_id: texto(f.negocio_id),
    corretor_id: texto(f.corretor_id) ?? userId,
  };
}

@ApiTags("Agenda")
@ApiBearerAuth()
@Controller("atividades")
export class AgendaController {
  /**
   * Semana da agenda (de/ate em AAAA-MM-DD, horário de Brasília) e atividades atrasadas.
   * corretor: id, "todos" ou vazio (= eu).
   */
  @Get()
  async semana(@SessaoAtual() { db, user }: Sessao, @Query() p: Record<string, string>) {
    const corretor = p.corretor === "todos" ? "" : p.corretor || user.id;
    const de = p.de || new Date().toISOString().slice(0, 10);
    const ate = p.ate || de;
    let q = db
      .from("atividades")
      .select("*")
      .gte("data_hora", new Date(`${de}T00:00:00-03:00`).toISOString())
      .lte("data_hora", new Date(`${ate}T23:59:59-03:00`).toISOString())
      .order("data_hora");
    if (corretor) q = q.eq("corretor_id", corretor);
    let pend = db.from("atividades").select("*").eq("concluida", false).lt("data_hora", new Date().toISOString()).order("data_hora").limit(30);
    if (corretor) pend = pend.eq("corretor_id", corretor);
    const [semana, atrasadas] = await Promise.all([q, pend]);
    return { atividades: semana.data ?? [], atrasadas: atrasadas.data ?? [] };
  }

  @Post()
  async criar(@SessaoAtual() { db, user }: Sessao, @Body() f: Corpo) {
    const dados = dadosAtividade(f, user.id);
    const { data, error } = await db.from("atividades").insert(dados).select("id").single();
    falhou(error);
    return { id: data!.id as string, contato_id: dados.contato_id, negocio_id: dados.negocio_id };
  }

  @Patch(":id")
  async atualizar(@SessaoAtual() { db, user }: Sessao, @Param("id") id: string, @Body() f: Corpo) {
    const dados = dadosAtividade(f, user.id);
    const { error } = await db.from("atividades").update(dados).eq("id", id);
    falhou(error);
    return { id, contato_id: dados.contato_id, negocio_id: dados.negocio_id };
  }

  /** Marca como feita (ou não). Ao concluir, registra no histórico do contato/negócio. */
  @Post(":id/conclusao")
  async conclusao(@SessaoAtual() { db, user }: Sessao, @Param("id") id: string, @Body() f: Corpo) {
    const concluida = marcado(f.concluida);
    const { data: a, error } = await db.from("atividades").update({ concluida }).eq("id", id).select("contato_id, negocio_id, titulo, tipo").single();
    falhou(error);
    if (a && concluida && (a.contato_id || a.negocio_id))
      await db.from("interacoes").insert({ contato_id: a.contato_id, negocio_id: a.negocio_id, autor_id: user.id, tipo: a.tipo, texto: `Atividade concluída: ${a.titulo}` });
    return { id, contato_id: a?.contato_id ?? null, negocio_id: a?.negocio_id ?? null };
  }

  @Delete(":id")
  async excluir(@SessaoAtual() { db }: Sessao, @Param("id") id: string) {
    const { data: a, error } = await db.from("atividades").delete().eq("id", id).select("contato_id, negocio_id").maybeSingle();
    falhou(error);
    return { id, contato_id: a?.contato_id ?? null, negocio_id: a?.negocio_id ?? null };
  }
}
