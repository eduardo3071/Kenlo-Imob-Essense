import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { existe, falhou } from "../comum/erro";
import { type Sessao, SessaoAtual } from "../comum/sessao";
import type { Contato, Imovel } from "../comum/tipos";
import { type Corpo, inteiro, limparBusca, marcado, parseNumero, texto } from "../comum/util";

function dadosContato(f: Corpo) {
  return {
    nome: texto(f.nome) ?? "Sem nome",
    email: texto(f.email),
    telefone: texto(f.telefone),
    whatsapp: texto(f.whatsapp) ?? texto(f.telefone),
    cpf_cnpj: texto(f.cpf_cnpj),
    data_nascimento: texto(f.data_nascimento),
    profissao: texto(f.profissao),
    tipo: (texto(f.tipo) ?? "lead") as Contato["tipo"],
    origem: texto(f.origem),
    temperatura: (texto(f.temperatura) ?? "morno") as Contato["temperatura"],
    interesse: (texto(f.interesse) ?? "compra") as Contato["interesse"],
    tipo_imovel_interesse: texto(f.tipo_imovel_interesse),
    orcamento_min: parseNumero(f.orcamento_min),
    orcamento_max: parseNumero(f.orcamento_max),
    quartos_min: inteiro(f.quartos_min),
    bairros_interesse: texto(f.bairros_interesse),
    cidade: texto(f.cidade),
    observacoes: texto(f.observacoes),
    corretor_id: texto(f.corretor_id),
    imovel_interesse_id: texto(f.imovel_interesse_id),
  };
}

@ApiTags("Contatos")
@ApiBearerAuth()
@Controller("contatos")
export class ContatosController {
  /** Lista com filtros (busca, tipo, temperatura, origem, corretor). */
  @Get()
  async listar(@SessaoAtual() { db }: Sessao, @Query() p: Record<string, string>) {
    let q = db.from("contatos").select("*", { count: "exact" }).order("created_at", { ascending: false }).limit(300);
    const busca = limparBusca(p.q);
    if (busca) q = q.or(`nome.ilike.%${busca}%,email.ilike.%${busca}%,telefone.ilike.%${busca}%,whatsapp.ilike.%${busca}%`);
    if (p.tipo) q = q.eq("tipo", p.tipo);
    if (p.temperatura) q = q.eq("temperatura", p.temperatura);
    if (p.origem) q = q.eq("origem", p.origem);
    if (p.corretor) q = q.eq("corretor_id", p.corretor);
    const [{ data, count }, imoveis] = await Promise.all([
      q,
      db.from("imoveis").select("id,codigo,titulo").eq("status", "disponivel").order("titulo").limit(500),
    ]);
    return { contatos: (data ?? []) as Contato[], total: count ?? 0, imoveisDisponiveis: imoveis.data ?? [] };
  }

  /** Proprietários (id, nome) para selects. */
  @Get("proprietarios")
  async proprietarios(@SessaoAtual() { db }: Sessao) {
    const { data } = await db.from("contatos").select("id,nome").eq("tipo", "proprietario").order("nome");
    return data ?? [];
  }

  /** Ficha do contato: negócios, agenda, histórico, imóveis dele e imóveis compatíveis com o perfil. */
  @Get(":id")
  async ficha(@SessaoAtual() { db }: Sessao, @Param("id") id: string) {
    const { data } = await db.from("contatos").select("*").eq("id", id).maybeSingle<Contato>();
    const c = existe(data, "Contato");
    const [negocios, atividades, interacoes, proprios] = await Promise.all([
      db.from("negocios").select("*").eq("contato_id", id).order("created_at", { ascending: false }),
      db.from("atividades").select("*").eq("contato_id", id).order("data_hora", { ascending: false }),
      db.from("interacoes").select("*").eq("contato_id", id).order("created_at", { ascending: false }).limit(100),
      db.from("imoveis").select("*").eq("proprietario_id", id),
    ]);

    let compat = db.from("imoveis").select("*").eq("status", "disponivel").limit(6);
    const campoValor = c.interesse === "locacao" ? "valor_locacao" : "valor_venda";
    if (c.interesse === "locacao") compat = compat.in("finalidade", ["locacao", "venda_locacao"]);
    else if (c.interesse === "compra") compat = compat.in("finalidade", ["venda", "venda_locacao"]);
    if (c.orcamento_max) compat = compat.lte(campoValor, c.orcamento_max * 1.1);
    if (c.orcamento_min) compat = compat.gte(campoValor, c.orcamento_min * 0.9);
    if (c.quartos_min) compat = compat.gte("quartos", c.quartos_min);
    if (c.tipo_imovel_interesse) compat = compat.ilike("tipo", `%${c.tipo_imovel_interesse}%`);
    if (c.cidade) compat = compat.ilike("cidade", `%${c.cidade}%`);
    const bairros = (c.bairros_interesse ?? "").split(",").map((b) => b.trim()).filter(Boolean);
    if (bairros.length) compat = compat.in("bairro", bairros);
    const { data: compativeis } = c.interesse === "venda_imovel" ? { data: [] } : await compat;

    return {
      contato: c,
      negocios: negocios.data ?? [],
      atividades: atividades.data ?? [],
      interacoes: interacoes.data ?? [],
      imoveisProprios: proprios.data ?? [],
      compativeis: (compativeis ?? []) as Imovel[],
    };
  }

  @Post()
  async criar(@SessaoAtual() { db, user }: Sessao, @Body() f: Corpo) {
    const dados = dadosContato(f);
    if (!dados.corretor_id) dados.corretor_id = user.id;
    const { data, error } = await db.from("contatos").insert(dados).select("id").single();
    falhou(error);
    await db.from("interacoes").insert({ contato_id: data!.id, autor_id: user.id, tipo: "sistema", texto: "Contato cadastrado no CRM." });

    // Cria o negócio na primeira etapa do funil, se pedido.
    let negocio_id: string | null = null;
    if (marcado(f.criar_negocio)) {
      const { data: etapa } = await db.from("etapas_funil").select("id").order("ordem").limit(1).maybeSingle();
      const { data: n } = await db
        .from("negocios")
        .insert({
          titulo: `${dados.nome} — ${dados.interesse === "locacao" ? "Locação" : "Compra"}`,
          contato_id: data!.id,
          imovel_id: dados.imovel_interesse_id,
          corretor_id: dados.corretor_id,
          etapa_id: etapa?.id ?? null,
          tipo: dados.interesse === "locacao" ? "locacao" : "venda",
          valor: dados.orcamento_max,
        })
        .select("id")
        .single();
      negocio_id = n?.id ?? null;
    }
    return { id: data!.id as string, negocio_id };
  }

  @Patch(":id")
  async atualizar(@SessaoAtual() { db }: Sessao, @Param("id") id: string, @Body() f: Corpo) {
    const { error } = await db.from("contatos").update(dadosContato(f)).eq("id", id);
    falhou(error);
    return { id };
  }

  @Patch(":id/temperatura")
  async temperatura(@SessaoAtual() { db }: Sessao, @Param("id") id: string, @Body() f: Corpo) {
    const { error } = await db.from("contatos").update({ temperatura: texto(f.temperatura) }).eq("id", id);
    falhou(error);
    return { id };
  }

  @Delete(":id")
  async excluir(@SessaoAtual() { db }: Sessao, @Param("id") id: string) {
    const { error } = await db.from("contatos").delete().eq("id", id);
    falhou(error);
    return { id };
  }
}

@ApiTags("Histórico (interações)")
@ApiBearerAuth()
@Controller("interacoes")
export class InteracoesController {
  /** Anotação no histórico do contato e/ou do negócio. */
  @Post()
  async criar(@SessaoAtual() { db, user }: Sessao, @Body() f: Corpo) {
    const textoNota = texto(f.texto);
    if (!textoNota) return { ok: false };
    const contato_id = texto(f.contato_id);
    const negocio_id = texto(f.negocio_id);
    const { error } = await db.from("interacoes").insert({ contato_id, negocio_id, autor_id: user.id, tipo: texto(f.tipo) ?? "nota", texto: textoNota });
    falhou(error);
    return { ok: true, contato_id, negocio_id };
  }
}
