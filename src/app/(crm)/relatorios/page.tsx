import { getEquipe, getSessao } from "@/lib/auth";
import { getOpcoes } from "@/lib/opcoes";
import { SelectAuto } from "@/components/client";
import { Cabecalho, Indicador, Secao } from "@/components/ui";
import { moeda, moedaCompacta } from "@/lib/format";

export const metadata = { title: "Relatórios" };

function Barras({ itens, formato = (v: number) => String(v) }: { itens: { rotulo: string; valor: number; extra?: string }[]; formato?: (v: number) => string }) {
  const max = Math.max(1, ...itens.map((i) => i.valor));
  if (itens.length === 0) return <p className="text-sm text-grafite/50">Sem dados no período.</p>;
  return (
    <div className="space-y-2.5">
      {itens.map((i) => (
        <div key={i.rotulo} className="grid grid-cols-[8rem_1fr_7rem] items-center gap-3 text-sm">
          <span className="truncate" title={i.rotulo}>
            {i.rotulo}
          </span>
          <div className="h-5 overflow-hidden rounded-md bg-fundo">
            <div className="h-full rounded-md bg-verde-700" style={{ width: `${(i.valor / max) * 100}%` }} />
          </div>
          <span className="text-right text-xs tabular-nums">
            {formato(i.valor)}
            {i.extra && <span className="block text-grafite/50">{i.extra}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

export default async function Relatorios({ searchParams }: PageProps<"/relatorios">) {
  const sp = await searchParams;
  const periodo = typeof sp.periodo === "string" ? sp.periodo : "90";
  const desde = new Date(Date.now() - Number(periodo) * 86_400_000).toISOString();
  const { supabase } = await getSessao();
  const [equipe, opcoes] = await Promise.all([getEquipe(), getOpcoes()]);

  const [contatos, negocios, visitas, contratos] = await Promise.all([
    supabase.from("contatos").select("origem, tipo, created_at").gte("created_at", desde),
    supabase.from("negocios").select("status, valor, corretor_id, etapa_id, motivo_perda, created_at, fechado_em, tipo").gte("created_at", desde),
    supabase.from("atividades").select("corretor_id, concluida").eq("tipo", "visita").gte("data_hora", desde),
    supabase.from("contratos").select("valor_comissao, comissao_paga, corretor_id, status, created_at").gte("created_at", desde),
  ]);
  const C = contatos.data ?? [];
  const N = negocios.data ?? [];
  const ganhos = N.filter((n) => n.status === "ganho");
  const perdidos = N.filter((n) => n.status === "perdido");
  const conversao = N.length ? Math.round((ganhos.length / N.length) * 100) : 0;
  const ticket = ganhos.length ? ganhos.reduce((s, n) => s + (Number(n.valor) || 0), 0) / ganhos.length : 0;
  const comissao = (contratos.data ?? []).filter((c) => c.status !== "cancelado").reduce((s, c) => s + (Number(c.valor_comissao) || 0), 0);

  const contar = <T,>(arr: T[], chave: (x: T) => string) => {
    const m = new Map<string, number>();
    arr.forEach((x) => m.set(chave(x), (m.get(chave(x)) ?? 0) + 1));
    return [...m.entries()].map(([rotulo, valor]) => ({ rotulo, valor })).sort((a, b) => b.valor - a.valor);
  };

  const origens = contar(C, (c) => c.origem || "Não informada");
  const motivos = contar(perdidos, (n) => n.motivo_perda || "Não informado");
  const porCorretor = equipe
    .map((e) => {
      const g = ganhos.filter((n) => n.corretor_id === e.id);
      const vis = (visitas.data ?? []).filter((v) => v.corretor_id === e.id && v.concluida).length;
      return { rotulo: e.nome, valor: g.reduce((s, n) => s + (Number(n.valor) || 0), 0), extra: `${g.length} venda(s) · ${vis} visita(s)` };
    })
    .sort((a, b) => b.valor - a.valor);

  const meses = new Map<string, number>();
  ganhos.forEach((n) => {
    const k = (n.fechado_em ?? n.created_at).slice(0, 7);
    meses.set(k, (meses.get(k) ?? 0) + (Number(n.valor) || 0));
  });
  const porMes = [...meses.entries()].sort().map(([k, v]) => ({ rotulo: new Date(`${k}-15`).toLocaleDateString("pt-BR", { month: "short", year: "numeric" }), valor: v }));

  // Conversão entre etapas (quantos negócios chegaram até cada etapa)
  const ordem = Object.fromEntries(opcoes.etapas.map((e) => [e.id, e.ordem]));
  const funil = opcoes.etapas.map((e) => ({
    rotulo: e.nome,
    valor: N.filter((n) => n.status === "ganho" || (n.etapa_id && (ordem[n.etapa_id] ?? 0) >= e.ordem)).length,
  }));

  return (
    <>
      <Cabecalho
        titulo="Relatórios"
        subtitulo="Desempenho comercial da Essense"
        acoes={
          <form>
            <SelectAuto name="periodo" defaultValue={periodo} className="campo w-auto">
              <option value="30">Últimos 30 dias</option>
              <option value="90">Últimos 90 dias</option>
              <option value="180">Últimos 6 meses</option>
              <option value="365">Últimos 12 meses</option>
            </SelectAuto>
          </form>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Indicador rotulo="Leads captados" valor={C.length} />
        <Indicador rotulo="Negócios criados" valor={N.length} />
        <Indicador rotulo="Taxa de conversão" valor={`${conversao}%`} detalhe={`${ganhos.length} ganhos · ${perdidos.length} perdidos`} />
        <Indicador rotulo="Ticket médio" valor={moedaCompacta(ticket)} />
        <Indicador rotulo="Comissões geradas" valor={moedaCompacta(comissao)} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Secao titulo="Vendas por corretor (ranking)">
          <Barras itens={porCorretor} formato={moedaCompacta} />
        </Secao>
        <Secao titulo="Leads por origem">
          <Barras itens={origens} />
        </Secao>
        <Secao titulo="Funil de conversão">
          <Barras itens={funil} />
        </Secao>
        <Secao titulo="Vendas fechadas por mês">
          <Barras itens={porMes} formato={moeda} />
        </Secao>
        <Secao titulo="Motivos de perda" className="lg:col-span-2">
          <Barras itens={motivos} />
        </Secao>
      </div>
    </>
  );
}
