import Link from "next/link";
import { getEquipe, getSessao } from "@/lib/auth";
import { getOpcoes } from "@/lib/opcoes";
import { Indicador, Secao, Selo, corTemperatura } from "@/components/ui";
import { ListaAtividades } from "@/components/historico";
import { ROTULOS, data, moedaCompacta } from "@/lib/format";
import type { Atividade, Contato } from "@/lib/types";

export const metadata = { title: "Painel" };

export default async function Painel() {
  const { supabase, profile, isAdmin } = await getSessao();
  const [equipe, opcoes] = await Promise.all([getEquipe(), getOpcoes()]);
  const pendentes = isAdmin ? equipe.filter((e) => !e.ativo).length : 0;
  const agora = new Date();
  const inicioMes = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 1, 3)).toISOString();
  const fimHoje = new Date(Date.now() + 2 * 86_400_000).toISOString();

  const [leadsMes, abertos, ganhosMes, imoveis, proximas, recentes, quentes] = await Promise.all([
    supabase.from("contatos").select("id", { count: "exact", head: true }).gte("created_at", inicioMes),
    supabase.from("negocios").select("valor, etapa_id").eq("status", "aberto"),
    supabase.from("negocios").select("valor, corretor_id").eq("status", "ganho").gte("fechado_em", inicioMes),
    supabase.from("imoveis").select("status"),
    supabase.from("atividades").select("*").eq("concluida", false).lte("data_hora", fimHoje).eq("corretor_id", profile.id).order("data_hora").limit(10),
    supabase.from("contatos").select("*").order("created_at", { ascending: false }).limit(6),
    supabase.from("contatos").select("id", { count: "exact", head: true }).eq("temperatura", "quente").eq("tipo", "lead"),
  ]);

  const negAbertos = abertos.data ?? [];
  const valorFunil = negAbertos.reduce((s, n) => s + (Number(n.valor) || 0), 0);
  const vendasMes = (ganhosMes.data ?? []).reduce((s, n) => s + (Number(n.valor) || 0), 0);
  const minhasVendas = (ganhosMes.data ?? []).filter((n) => n.corretor_id === profile.id).reduce((s, n) => s + (Number(n.valor) || 0), 0);
  const disp = (imoveis.data ?? []).filter((i) => i.status === "disponivel").length;
  const porEtapa = opcoes.etapas.map((e) => ({
    ...e,
    qtd: negAbertos.filter((n) => n.etapa_id === e.id).length,
    valor: negAbertos.filter((n) => n.etapa_id === e.id).reduce((s, n) => s + (Number(n.valor) || 0), 0),
  }));
  const maxQtd = Math.max(1, ...porEtapa.map((e) => e.qtd));
  const nomes = Object.fromEntries(equipe.map((e) => [e.id, e.nome]));
  const meta = Number(profile.meta_mensal) || 0;
  const hora = Number(agora.toLocaleString("pt-BR", { hour: "numeric", hour12: false, timeZone: "America/Sao_Paulo" }));
  const saudacao = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";

  return (
    <>
      <div className="mb-6">
        <p className="text-sm tracking-[0.2em] text-cobre uppercase">{saudacao}</p>
        <h1 className="text-3xl font-light text-verde-900">{profile.nome.split(" ")[0]}, aqui está o seu dia.</h1>
      </div>

      {pendentes > 0 && (
        <Link href="/equipe" className="card mb-6 flex items-center justify-between border-cobre/40 bg-cobre-100/50 p-4 text-sm hover:shadow-md">
          <span>
            <b>{pendentes}</b> pessoa(s) aguardando aprovação de acesso ao CRM.
          </span>
          <span className="link">Revisar em Equipe →</span>
        </Link>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Indicador rotulo="Novos leads no mês" valor={leadsMes.count ?? 0} detalhe={`${quentes.count ?? 0} leads quentes`} href="/contatos?tipo=lead" />
        <Indicador rotulo="Negócios em andamento" valor={negAbertos.length} detalhe={`${moedaCompacta(valorFunil)} no funil`} href="/funil" />
        <Indicador rotulo="Vendas no mês" valor={moedaCompacta(vendasMes)} detalhe={`${(ganhosMes.data ?? []).length} negócio(s) ganhos`} href="/funil?status=ganho" />
        <Indicador rotulo="Imóveis disponíveis" valor={disp} detalhe={`${(imoveis.data ?? []).length} na carteira`} href="/imoveis" />
        <Indicador
          rotulo="Minha meta do mês"
          valor={meta ? `${Math.round((minhasVendas / meta) * 100)}%` : moedaCompacta(minhasVendas)}
          detalhe={meta ? `${moedaCompacta(minhasVendas)} de ${moedaCompacta(meta)}` : "Defina sua meta em Meu perfil"}
          href="/perfil"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Secao
          titulo="Funil de vendas"
          className="xl:col-span-2"
          acoes={
            <Link href="/funil" className="link text-sm">
              Abrir quadro →
            </Link>
          }
        >
          <div className="space-y-3">
            {porEtapa.map((e) => (
              <div key={e.id} className="grid grid-cols-[9rem_1fr_6rem] items-center gap-3 text-sm">
                <span className="truncate">{e.nome}</span>
                <div className="h-7 overflow-hidden rounded-lg bg-fundo">
                  <div className="flex h-full items-center rounded-lg px-2 text-xs font-medium text-white" style={{ width: `${Math.max(6, (e.qtd / maxQtd) * 100)}%`, background: e.cor }}>
                    {e.qtd}
                  </div>
                </div>
                <span className="text-right text-xs text-grafite/60 tabular-nums">{moedaCompacta(e.valor)}</span>
              </div>
            ))}
          </div>
        </Secao>

        <Secao
          titulo="Minha agenda (hoje e amanhã)"
          acoes={
            <Link href="/agenda" className="link text-sm">
              Agenda →
            </Link>
          }
        >
          <ListaAtividades itens={(proximas.data ?? []) as Atividade[]} />
        </Secao>

        <Secao
          titulo="Leads recentes"
          className="xl:col-span-3"
          acoes={
            <Link href="/contatos" className="link text-sm">
              Ver todos →
            </Link>
          }
        >
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Origem</th>
                  <th>Interesse</th>
                  <th>Temperatura</th>
                  <th>Corretor</th>
                  <th>Entrada</th>
                </tr>
              </thead>
              <tbody>
                {((recentes.data ?? []) as Contato[]).map((c) => (
                  <tr key={c.id}>
                    <td>
                      <Link href={`/contatos/${c.id}`} className="link">
                        {c.nome}
                      </Link>
                    </td>
                    <td>{c.origem ?? "—"}</td>
                    <td>{ROTULOS.interesse[c.interesse]}</td>
                    <td>
                      <Selo cor={corTemperatura[c.temperatura]}>{ROTULOS.temperatura[c.temperatura]}</Selo>
                    </td>
                    <td>{c.corretor_id ? nomes[c.corretor_id] : "—"}</td>
                    <td>{data(c.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Secao>
      </div>
    </>
  );
}
