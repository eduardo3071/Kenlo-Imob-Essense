import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Controller, Get, Query } from "@nestjs/common";
import { type Sessao, SessaoAtual } from "../comum/sessao";

type Etapa = { id: string; nome: string; ordem: number; cor: string };

@ApiTags("Painel e relatórios")
@ApiBearerAuth()
@Controller()
export class PainelController {
  /** Indicadores da tela inicial. */
  @Get("painel")
  async painel(@SessaoAtual() { db, profile, isAdmin }: Sessao) {
    const agora = new Date();
    const inicioMes = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 1, 3)).toISOString();
    const fimHoje = new Date(Date.now() + 2 * 86_400_000).toISOString();
    const [leadsMes, abertos, ganhosMes, imoveis, proximas, recentes, quentes, etapas, pendentes] = await Promise.all([
      db.from("contatos").select("id", { count: "exact", head: true }).gte("created_at", inicioMes),
      db.from("negocios").select("valor, etapa_id").eq("status", "aberto"),
      db.from("negocios").select("valor, corretor_id").eq("status", "ganho").gte("fechado_em", inicioMes),
      db.from("imoveis").select("status"),
      db.from("atividades").select("*").eq("concluida", false).lte("data_hora", fimHoje).eq("corretor_id", profile.id).order("data_hora").limit(10),
      db.from("contatos").select("*").order("created_at", { ascending: false }).limit(6),
      db.from("contatos").select("id", { count: "exact", head: true }).eq("temperatura", "quente").eq("tipo", "lead"),
      db.from("etapas_funil").select("*").order("ordem"),
      isAdmin ? db.from("profiles").select("id", { count: "exact", head: true }).eq("ativo", false) : Promise.resolve({ count: 0 }),
    ]);
    const soma = (l: { valor: unknown }[]) => l.reduce((s, n) => s + (Number(n.valor) || 0), 0);
    const negAbertos = abertos.data ?? [];
    const ganhos = ganhosMes.data ?? [];
    const listaImoveis = imoveis.data ?? [];
    return {
      leadsMes: leadsMes.count ?? 0,
      quentes: quentes.count ?? 0,
      negociosAbertos: negAbertos.length,
      valorFunil: soma(negAbertos),
      vendasMes: soma(ganhos),
      ganhosMes: ganhos.length,
      minhasVendas: soma(ganhos.filter((n) => n.corretor_id === profile.id)),
      imoveisDisponiveis: listaImoveis.filter((i) => i.status === "disponivel").length,
      imoveisCarteira: listaImoveis.length,
      porEtapa: ((etapas.data ?? []) as Etapa[]).map((e) => {
        const daEtapa = negAbertos.filter((n) => n.etapa_id === e.id);
        return { ...e, qtd: daEtapa.length, valor: soma(daEtapa) };
      }),
      proximas: proximas.data ?? [],
      recentes: recentes.data ?? [],
      pendentes: pendentes.count ?? 0,
    };
  }

  /** Relatórios do período (dias). */
  @Get("relatorios")
  async relatorios(@SessaoAtual() { db }: Sessao, @Query("periodo") periodo = "90") {
    const dias = Math.min(3650, Math.max(1, Number(periodo) || 90));
    const desde = new Date(Date.now() - dias * 86_400_000).toISOString();
    const [contatos, negocios, visitas, contratos, equipe, etapasR] = await Promise.all([
      db.from("contatos").select("origem, tipo, created_at").gte("created_at", desde),
      db.from("negocios").select("status, valor, corretor_id, etapa_id, motivo_perda, created_at, fechado_em, tipo").gte("created_at", desde),
      db.from("atividades").select("corretor_id, concluida").eq("tipo", "visita").gte("data_hora", desde),
      db.from("contratos").select("valor_comissao, comissao_paga, corretor_id, status, created_at").gte("created_at", desde),
      db.from("profiles").select("id, nome").eq("ativo", true).order("nome"),
      db.from("etapas_funil").select("*").order("ordem"),
    ]);
    const C = contatos.data ?? [];
    const N = negocios.data ?? [];
    const etapas = (etapasR.data ?? []) as Etapa[];
    const ganhos = N.filter((n) => n.status === "ganho");
    const perdidos = N.filter((n) => n.status === "perdido");
    const contar = <T>(arr: T[], chave: (x: T) => string) => {
      const m = new Map<string, number>();
      arr.forEach((x) => m.set(chave(x), (m.get(chave(x)) ?? 0) + 1));
      return [...m.entries()].map(([rotulo, valor]) => ({ rotulo, valor })).sort((a, b) => b.valor - a.valor);
    };
    const porCorretor = (equipe.data ?? [])
      .map((e) => {
        const g = ganhos.filter((n) => n.corretor_id === e.id);
        const vis = (visitas.data ?? []).filter((v) => v.corretor_id === e.id && v.concluida).length;
        return { rotulo: e.nome as string, valor: g.reduce((s, n) => s + (Number(n.valor) || 0), 0), extra: `${g.length} venda(s) · ${vis} visita(s)` };
      })
      .sort((a, b) => b.valor - a.valor);
    const meses = new Map<string, number>();
    ganhos.forEach((n) => {
      const k = String(n.fechado_em ?? n.created_at).slice(0, 7);
      meses.set(k, (meses.get(k) ?? 0) + (Number(n.valor) || 0));
    });
    const ordem = Object.fromEntries(etapas.map((e) => [e.id, e.ordem]));
    return {
      periodo: String(dias),
      totalContatos: C.length,
      totalNegocios: N.length,
      ganhos: ganhos.length,
      perdidos: perdidos.length,
      conversao: N.length ? Math.round((ganhos.length / N.length) * 100) : 0,
      ticket: ganhos.length ? ganhos.reduce((s, n) => s + (Number(n.valor) || 0), 0) / ganhos.length : 0,
      comissao: (contratos.data ?? []).filter((c) => c.status !== "cancelado").reduce((s, c) => s + (Number(c.valor_comissao) || 0), 0),
      origens: contar(C, (c) => c.origem || "Não informada"),
      motivos: contar(perdidos, (n) => n.motivo_perda || "Não informado"),
      porCorretor,
      porMes: [...meses.entries()].sort().map(([mes, valor]) => ({ mes, valor })),
      funil: etapas.map((e) => ({
        rotulo: e.nome,
        valor: N.filter((n) => n.status === "ganho" || (n.etapa_id && (ordem[n.etapa_id] ?? 0) >= e.ordem)).length,
      })),
    };
  }
}
