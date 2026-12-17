import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Entrada única do CRM para tudo que chega de fora:
 *  - site (formulários: imóvel, fale conosco, cadastre seu imóvel)
 *  - WhatsApp (pedidos registrados pelo assistente no n8n e conversas)
 *  - Portal da Equipe (mudanças de status/responsável dos pedidos)
 *
 * É idempotente: cada item vem com `fonte` + `id_externo`. Se o mesmo item chegar de novo,
 * nada é duplicado; se o status mudou, o CRM registra a mudança no histórico e conclui a tarefa.
 */

export type Entrada = {
  nome: string | null;
  telefone: string | null;
  email: string | null;
  cpf: string | null;
  mensagem: string | null;
  codigo_imovel: string | null;
  interesse: string | null;
  origem: string | null;
  fonte: string | null;
  id_externo: string | null;
  assunto: string | null;
  status: string | null;
  responsavel: string | null;
  observacao: string | null;
  criar_negocio: boolean | null;
  criar_tarefa: boolean | null;
};

export const ASSUNTOS: Record<string, { rotulo: string; negocio?: "venda" | "locacao"; interesse: string; tipoContato?: "cliente" }> = {
  boleto: { rotulo: "2ª via de boleto", interesse: "locacao", tipoContato: "cliente" },
  manutencao: { rotulo: "Manutenção", interesse: "locacao", tipoContato: "cliente" },
  rescisao: { rotulo: "Rescisão", interesse: "locacao", tipoContato: "cliente" },
  interesse: { rotulo: "Quer alugar", negocio: "locacao", interesse: "locacao" },
  vendas: { rotulo: "Vendas", negocio: "venda", interesse: "compra" },
  financiamento: { rotulo: "Financiamento", negocio: "venda", interesse: "compra" },
  atendimento: { rotulo: "Atendimento geral", interesse: "compra" },
  outro: { rotulo: "Outro assunto", interesse: "compra" },
};

const STATUS: Record<string, string> = { aberto: "Aberto", "em andamento": "Em andamento", concluido: "Concluído" };
const concluido = (s: string | null) => s === "concluido";

function normalizaStatus(s: string | null) {
  const v = (s ?? "").trim().toLowerCase();
  if (["concluído", "concluido", "fechado", "resolvido"].includes(v)) return "concluido";
  if (["em andamento", "em_andamento", "andamento"].includes(v)) return "em andamento";
  return v ? "aberto" : null;
}

export class ErroEntrada extends Error {}

export async function receber(supabase: SupabaseClient, e: Entrada) {
  const fonte = (e.fonte ?? (e.origem?.toLowerCase().includes("whatsapp") ? "whatsapp" : "site")).toLowerCase().slice(0, 30);
  const status = normalizaStatus(e.status);
  const assunto = e.assunto && ASSUNTOS[e.assunto] ? e.assunto : e.assunto ? "outro" : null;
  const regra = assunto ? ASSUNTOS[assunto] : null;

  // 1) Já recebido? Só acompanha a mudança de status/responsável.
  if (e.id_externo) {
    const { data: antes, error: erroAntes } = await supabase
      .from("integracoes_recebidas")
      .select("contato_id,negocio_id,atividade_id,status")
      .eq("origem", fonte)
      .eq("id_externo", e.id_externo)
      .maybeSingle();
    if (erroAntes) throw new Error(`Integrações: ${erroAntes.message}`);
    if (antes) {
      if (!status || status === antes.status) return { ok: true, situacao: "sem_mudanca", contato_id: antes.contato_id };
      const partes = [`Status no Portal da Equipe: ${STATUS[status] ?? status}`];
      if (e.responsavel) partes.push(`Responsável: ${e.responsavel}`);
      if (e.observacao) partes.push(`Observação: ${e.observacao}`);
      if (antes.contato_id)
        await supabase.from("interacoes").insert({ contato_id: antes.contato_id, negocio_id: antes.negocio_id, tipo: "sistema", texto: partes.join("\n") });
      if (antes.atividade_id) await supabase.from("atividades").update({ concluida: concluido(status) }).eq("id", antes.atividade_id);
      await supabase
        .from("integracoes_recebidas")
        .update({ status, atualizado_em: new Date().toISOString() })
        .eq("origem", fonte)
        .eq("id_externo", e.id_externo);
      return { ok: true, situacao: "status_atualizado", contato_id: antes.contato_id };
    }
  }

  if (!e.nome || (!e.telefone && !e.email)) throw new ErroEntrada("Informe nome e telefone ou e-mail.");

  // 2) Imóvel citado (código do site).
  const { data: imovel } = e.codigo_imovel
    ? await supabase.from("imoveis").select("id,titulo,corretor_id,finalidade").ilike("codigo", e.codigo_imovel).maybeSingle()
    : { data: null };
  const interesse = e.interesse ?? regra?.interesse ?? (imovel?.finalidade === "locacao" ? "locacao" : "compra");

  // 3) Contato existente: mesmo telefone (ignora máscara, +55 e 9º dígito) ou mesmo e-mail.
  let contatoId: string | null = null;
  let corretor: string | null = null;
  if (e.telefone) {
    const { data, error } = await supabase.rpc("contato_por_telefone", { t: e.telefone });
    if (error) throw new Error(`Busca por telefone: ${error.message}`);
    contatoId = (data as string | null) ?? null;
  }
  if (!contatoId && e.email) {
    const { data } = await supabase.from("contatos").select("id").ilike("email", e.email.replace(/[%_]/g, "")).limit(1).maybeSingle();
    contatoId = data?.id ?? null;
  }
  if (contatoId) {
    const { data } = await supabase.from("contatos").select("corretor_id,cpf_cnpj").eq("id", contatoId).single();
    corretor = data?.corretor_id ?? null;
    if (e.cpf && !data?.cpf_cnpj) await supabase.from("contatos").update({ cpf_cnpj: e.cpf }).eq("id", contatoId);
  }
  corretor ??= (imovel?.corretor_id as string | null) ?? null;
  const novo = !contatoId;
  if (!contatoId) {
    const { data, error } = await supabase
      .from("contatos")
      .insert({
        nome: e.nome,
        telefone: e.telefone,
        whatsapp: e.telefone,
        email: e.email,
        cpf_cnpj: e.cpf,
        origem: e.origem ?? (fonte === "whatsapp" ? "WhatsApp" : "Site"),
        tipo: regra?.tipoContato ?? "lead",
        temperatura: regra?.negocio || fonte === "site" ? "quente" : "morno",
        interesse: ["compra", "locacao", "ambos", "venda_imovel"].includes(interesse) ? interesse : "compra",
        imovel_interesse_id: imovel?.id ?? null,
        corretor_id: corretor,
        observacoes: e.mensagem,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    contatoId = data.id as string;
  }

  // 4) Negócio no funil (leads do site e pedidos de compra/locação/financiamento).
  const criarNegocio = e.criar_negocio ?? (regra ? Boolean(regra.negocio) : fonte === "site");
  let negocioId: string | null = null;
  if (criarNegocio) {
    const { data: aberto } = await supabase.from("negocios").select("id").eq("contato_id", contatoId).eq("status", "aberto").limit(1).maybeSingle();
    if (aberto && !imovel) negocioId = aberto.id;
    else {
      const { data: etapa } = await supabase.from("etapas_funil").select("id").order("ordem").limit(1).maybeSingle();
      const { data } = await supabase
        .from("negocios")
        .insert({
          titulo: `${e.nome}${imovel ? ` — ${e.codigo_imovel}` : regra ? ` — ${regra.rotulo}` : ""}`,
          contato_id: contatoId,
          imovel_id: imovel?.id ?? null,
          corretor_id: corretor,
          etapa_id: etapa?.id ?? null,
          tipo: (regra?.negocio ?? (interesse === "locacao" ? "locacao" : "venda")) as string,
        })
        .select("id")
        .single();
      negocioId = data?.id ?? null;
    }
  }

  // 5) Histórico do contato.
  const titulo = fonte === "whatsapp" ? `WhatsApp — ${regra?.rotulo ?? "mensagem"}` : `Lead recebido via ${e.origem ?? fonte}`;
  const texto = [
    `${titulo}${imovel ? ` — interesse no imóvel ${e.codigo_imovel} (${imovel.titulo})` : ""}.`,
    e.mensagem && `Mensagem: ${e.mensagem}`,
    status && `Status: ${STATUS[status] ?? status}`,
    e.responsavel && `Responsável: ${e.responsavel}`,
    !novo && "(Contato já existia no CRM.)",
  ]
    .filter(Boolean)
    .join("\n");
  await supabase.from("interacoes").insert({ contato_id: contatoId, negocio_id: negocioId, tipo: fonte === "whatsapp" ? "whatsapp" : "sistema", texto });

  // 6) Tarefa na agenda para a equipe responder (pedidos do WhatsApp).
  let atividadeId: string | null = null;
  if (e.criar_tarefa ?? fonte === "whatsapp") {
    const { data } = await supabase
      .from("atividades")
      .insert({
        tipo: "whatsapp",
        titulo: `${regra?.rotulo ?? "Retornar contato"} — ${e.nome}`,
        descricao: e.mensagem,
        data_hora: new Date().toISOString(),
        duracao_min: 15,
        concluida: concluido(status),
        contato_id: contatoId,
        negocio_id: negocioId,
        imovel_id: imovel?.id ?? null,
        corretor_id: corretor,
      })
      .select("id")
      .single();
    atividadeId = data?.id ?? null;
  }

  if (e.id_externo) {
    const { error } = await supabase.from("integracoes_recebidas").upsert({
      origem: fonte,
      id_externo: e.id_externo,
      contato_id: contatoId,
      negocio_id: negocioId,
      atividade_id: atividadeId,
      status,
    });
    if (error) throw new Error(`Integrações: ${error.message}`);
  }

  return { ok: true, situacao: novo ? "contato_criado" : "contato_existente", contato_id: contatoId, negocio_id: negocioId };
}
