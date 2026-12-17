import { redirect } from "next/navigation";
import { Trash2 } from "lucide-react";
import { getSessao } from "@/lib/auth";
import { api } from "@/lib/api";
import { BotaoEnviar } from "@/components/client";
import { Cabecalho, Secao } from "@/components/ui";
import { dataHora } from "@/lib/format";
import type { Etapa } from "@/lib/types";

type Importacao = { id: string; created_at: string; total: number | null; criados: number | null; atualizados: number | null; erros: number | null; mensagem: string | null };
import { excluirEtapa, salvarEtapa, salvarFeed } from "./actions";
import { Sincronizar } from "./sincronizar";

export const metadata = { title: "Configurações" };

export default async function Configuracoes() {
  const { isAdmin } = await getSessao();
  if (!isAdmin) redirect("/");
  const cfg = await api<{ urlFeed: string; etapas: Etapa[]; importacoes: Importacao[] }>("/configuracoes");
  const etapas = cfg.etapas;
  const logs = { data: cfg.importacoes };
  const urlFeed = cfg.urlFeed;

  return (
    <>
      <Cabecalho titulo="Configurações" subtitulo="Integração com o Kenlo, funil de vendas e captação de leads" />
      <div className="grid gap-6 xl:grid-cols-2">
        <Secao titulo="Integração Kenlo Imob" className="scroll-mt-24 xl:col-span-2">
          <div id="kenlo" className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <p className="text-sm text-grafite/70">
                O CRM importa a carteira de imóveis pelo <b>feed XML</b> que o Kenlo gera para os portais. No Kenlo Imob, acesse a área de
                integrações com portais e copie a URL do XML (formato VRSync / Viva Real–ZAP ou o XML de carga). A sincronização automática roda
                todos os dias pela API do CRM (Vercel Cron).
              </p>
              <form action={salvarFeed} className="space-y-2">
                <label className="block">
                  <span className="rotulo">URL do feed XML</span>
                  <input name="url" type="url" defaultValue={urlFeed} placeholder="https://…/xml/vrsync/….xml" className="campo font-mono text-xs" />
                </label>
                <BotaoEnviar className="btn-primario btn-sm">Salvar URL</BotaoEnviar>
              </form>
              <Sincronizar />
            </div>
            <div>
              <p className="rotulo">Últimas sincronizações</p>
              {(logs.data ?? []).length === 0 ? (
                <p className="text-sm text-grafite/50">Nenhuma sincronização ainda.</p>
              ) : (
                <table className="tabela">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Lidos</th>
                      <th>Novos</th>
                      <th>Atualiz.</th>
                      <th>Erros</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(logs.data ?? []).map((l) => (
                      <tr key={l.id} title={l.mensagem ?? ""}>
                        <td className="whitespace-nowrap">{dataHora(l.created_at)}</td>
                        <td>{l.total}</td>
                        <td>{l.criados}</td>
                        <td>{l.atualizados}</td>
                        <td className={l.erros ? "text-red-600" : ""}>{l.erros}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </Secao>

        <Secao titulo="Etapas do funil de vendas">
          <div className="space-y-2">
            {etapas.map((e) => (
              <div key={e.id} className="flex items-center gap-2">
                <form action={salvarEtapa} className="flex flex-1 items-center gap-2">
                  <input type="hidden" name="id" value={e.id} />
                  <input name="ordem" type="number" defaultValue={e.ordem} className="campo w-16" title="Ordem" />
                  <input name="cor" type="color" defaultValue={e.cor} className="h-9 w-10 rounded-lg border border-black/10" title="Cor" />
                  <input name="nome" defaultValue={e.nome} className="campo flex-1" />
                  <input name="probabilidade" type="number" min={0} max={100} defaultValue={e.probabilidade} className="campo w-20" title="Probabilidade (%)" />
                  <BotaoEnviar className="btn-secundario btn-sm" pendente="…">
                    Salvar
                  </BotaoEnviar>
                </form>
                <form action={excluirEtapa}>
                  <input type="hidden" name="id" value={e.id} />
                  <button className="p-2 text-grafite/30 hover:text-red-600" title="Excluir etapa">
                    <Trash2 size={16} />
                  </button>
                </form>
              </div>
            ))}
            <form action={salvarEtapa} className="flex items-center gap-2 border-t border-black/5 pt-3">
              <input name="ordem" type="number" defaultValue={(etapas.at(-1)?.ordem ?? 0) + 1} className="campo w-16" />
              <input name="cor" type="color" defaultValue="#BF8858" className="h-9 w-10 rounded-lg border border-black/10" />
              <input name="nome" required placeholder="Nova etapa" className="campo flex-1" />
              <input name="probabilidade" type="number" min={0} max={100} defaultValue={50} className="campo w-20" />
              <BotaoEnviar className="btn-primario btn-sm" pendente="…">
                Adicionar
              </BotaoEnviar>
            </form>
            <p className="text-xs text-grafite/50">Ordem · cor · nome · probabilidade de fechamento (%)</p>
          </div>
        </Secao>

        <Secao titulo="Captação de leads (site, landing pages e portais)">
          <p className="text-sm text-grafite/70">
            Formulários do site, landing pages ou automações (Zapier, Make, n8n, RD Station) podem enviar leads direto para o CRM com uma chamada{" "}
            <code>POST</code> para <code>/api/leads</code>. Os leads entram como “Novo lead” no funil.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-xl bg-verde-900 p-4 text-xs text-white/90">{`POST /api/leads
Authorization: Bearer <LEADS_API_TOKEN>
Content-Type: application/json

{
  "nome": "Maria Souza",
  "telefone": "11999999999",
  "email": "maria@email.com",
  "mensagem": "Tenho interesse no apartamento",
  "origem": "Site",
  "codigo_imovel": "AP0123",
  "interesse": "compra"
}`}</pre>
          <p className="mt-2 text-xs text-grafite/50">
            O token é definido na variável de ambiente <code>LEADS_API_TOKEN</code> no Vercel. O lead é distribuído para o corretor captador do imóvel
            (quando houver) ou fica sem responsável para o gerente distribuir.
          </p>
        </Secao>
      </div>
    </>
  );
}
