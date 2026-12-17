import { api } from "@/lib/api";

type Item = { rotulo: string; valor: number; extra?: string };
type Relatorio = {
  totalContatos: number;
  totalNegocios: number;
  ganhos: number;
  perdidos: number;
  conversao: number;
  ticket: number;
  comissao: number;
  origens: Item[];
  motivos: Item[];
  porCorretor: Item[];
  porMes: { mes: string; valor: number }[];
  funil: Item[];
};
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
  const r = await api<Relatorio>("/relatorios", { busca: { periodo } });
  const { conversao, ticket, comissao, origens, motivos, porCorretor, funil } = r;
  const porMes = r.porMes.map(({ mes, valor }) => ({ rotulo: new Date(`${mes}-15`).toLocaleDateString("pt-BR", { month: "short", year: "numeric" }), valor }));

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
        <Indicador rotulo="Leads captados" valor={r.totalContatos} />
        <Indicador rotulo="Negócios criados" valor={r.totalNegocios} />
        <Indicador rotulo="Taxa de conversão" valor={`${conversao}%`} detalhe={`${r.ganhos} ganhos · ${r.perdidos} perdidos`} />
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
