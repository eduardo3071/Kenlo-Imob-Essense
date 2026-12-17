import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { existe, falhou } from "../comum/erro";
import { type Sessao, SessaoAtual } from "../comum/sessao";
import type { Negocio } from "../comum/tipos";
import { type Corpo, parseNumero, texto } from "../comum/util";

type Db = Sessao["db"];

async function primeiraEtapa(db: Db) {
  const { data } = await db.from("etapas_funil").select("id").order("ordem").limit(1).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

function dadosNegocio(f: Corpo, userId: string) {
  return {
    titulo: texto(f.titulo) ?? "Negócio",
    contato_id: texto(f.contato_id),
    imovel_id: texto(f.imovel_id),
    corretor_id: texto(f.corretor_id) ?? userId,
    etapa_id: texto(f.etapa_id),
    tipo: (texto(f.tipo) ?? "venda") as "venda",
    valor: parseNumero(f.valor),
    previsao_fechamento: texto(f.previsao_fechamento),
    observacoes: texto(f.observacoes),
  };
}

@ApiTags("Funil (negócios)")
@ApiBearerAuth()
@Controller("negocios")
export class NegociosController {
  /** Quadro do funil (com nome do contato e do imóvel). */
  @Get()
  async listar(@SessaoAtual() { db }: Sessao, @Query() p: Record<string, string>) {
    let q = db
      .from("negocios")
      .select("*, contatos(nome), imoveis(titulo,codigo)")
      .eq("status", p.status || "aberto")
      .order("updated_at", { ascending: false })
      .limit(500);
    if (p.corretor) q = q.eq("corretor_id", p.corretor);
    if (p.tipo) q = q.eq("tipo", p.tipo);
    const { data } = await q;
    return data ?? [];
  }

  /** Negócios em andamento (id, título) para selects. */
  @Get("abertos")
  async abertos(@SessaoAtual() { db }: Sessao) {
    const { data } = await db.from("negocios").select("id,titulo").eq("status", "aberto").order("titulo");
    return data ?? [];
  }

  /** Página do negócio: contato, imóvel, agenda, histórico, propostas e contratos. */
  @Get(":id")
  async ficha(@SessaoAtual() { db }: Sessao, @Param("id") id: string) {
    const { data } = await db.from("negocios").select("*").eq("id", id).maybeSingle<Negocio>();
    const n = existe(data, "Negócio");
    const [contato, imovel, atividades, interacoes, propostas, contratos] = await Promise.all([
      n.contato_id ? db.from("contatos").select("*").eq("id", n.contato_id).maybeSingle() : Promise.resolve({ data: null }),
      n.imovel_id ? db.from("imoveis").select("*").eq("id", n.imovel_id).maybeSingle() : Promise.resolve({ data: null }),
      db.from("atividades").select("*").eq("negocio_id", id).order("data_hora", { ascending: false }),
      db.from("interacoes").select("*").eq("negocio_id", id).order("created_at", { ascending: false }),
      db.from("propostas").select("*").eq("negocio_id", id).order("created_at", { ascending: false }),
      db.from("contratos").select("id,numero,status").eq("negocio_id", id),
    ]);
    return {
      negocio: n,
      contato: contato.data,
      imovel: imovel.data,
      atividades: atividades.data ?? [],
      interacoes: interacoes.data ?? [],
      propostas: propostas.data ?? [],
      contratos: contratos.data ?? [],
    };
  }

  @Post()
  async criar(@SessaoAtual() { db, user }: Sessao, @Body() f: Corpo) {
    const dados = dadosNegocio(f, user.id);
    dados.etapa_id ??= await primeiraEtapa(db);
    const { data, error } = await db.from("negocios").insert(dados).select("id").single();
    falhou(error);
    await db.from("interacoes").insert({ negocio_id: data!.id, contato_id: dados.contato_id, autor_id: user.id, tipo: "sistema", texto: `Negócio criado: ${dados.titulo}` });
    return { id: data!.id as string, contato_id: dados.contato_id };
  }

  @Patch(":id")
  async atualizar(@SessaoAtual() { db, user }: Sessao, @Param("id") id: string, @Body() f: Corpo) {
    const dados = dadosNegocio(f, user.id);
    dados.etapa_id ??= await primeiraEtapa(db);
    const { error } = await db.from("negocios").update(dados).eq("id", id);
    falhou(error);
    return { id, contato_id: dados.contato_id };
  }

  /** Mover de etapa (arrastar no quadro). */
  @Post(":id/mover")
  async mover(@SessaoAtual() { db, user }: Sessao, @Param("id") id: string, @Body() f: Corpo) {
    const etapaId = String(f.etapa_id ?? "");
    const { data: etapa } = await db.from("etapas_funil").select("nome").eq("id", etapaId).single();
    const { data: neg, error } = await db.from("negocios").update({ etapa_id: etapaId }).eq("id", id).select("contato_id").single();
    falhou(error);
    await db.from("interacoes").insert({ negocio_id: id, contato_id: neg!.contato_id, autor_id: user.id, tipo: "etapa", texto: `Movido para a etapa "${etapa?.nome}".` });
    return { id, contato_id: neg!.contato_id as string | null };
  }

  /** Ganho, perdido ou reaberto. Ganho vira cliente e marca o imóvel como vendido/alugado. */
  @Post(":id/finalizar")
  async finalizar(@SessaoAtual() { db, user }: Sessao, @Param("id") id: string, @Body() f: Corpo) {
    const status = String(f.status) as "ganho" | "perdido" | "aberto";
    const motivo = texto(f.motivo_perda);
    const { data: neg, error } = await db
      .from("negocios")
      .update({ status, motivo_perda: status === "perdido" ? motivo : null, fechado_em: status === "aberto" ? null : new Date().toISOString() })
      .eq("id", id)
      .select("contato_id, imovel_id, tipo")
      .single();
    falhou(error);
    const msg = status === "ganho" ? "Negócio GANHO 🎉" : status === "perdido" ? `Negócio perdido${motivo ? `: ${motivo}` : ""}` : "Negócio reaberto";
    await db.from("interacoes").insert({ negocio_id: id, contato_id: neg!.contato_id, autor_id: user.id, tipo: "status", texto: msg });
    if (status === "ganho") {
      if (neg!.contato_id) await db.from("contatos").update({ tipo: "cliente" }).eq("id", neg!.contato_id).eq("tipo", "lead");
      if (neg!.imovel_id) await db.from("imoveis").update({ status: neg!.tipo === "locacao" ? "alugado" : "vendido" }).eq("id", neg!.imovel_id);
    }
    return { id, contato_id: neg!.contato_id as string | null, imovel_id: neg!.imovel_id as string | null };
  }

  @Delete(":id")
  async excluir(@SessaoAtual() { db }: Sessao, @Param("id") id: string) {
    const { error } = await db.from("negocios").delete().eq("id", id);
    falhou(error);
    return { id };
  }
}
