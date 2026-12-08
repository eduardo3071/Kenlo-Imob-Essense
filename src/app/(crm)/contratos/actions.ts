"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessao } from "@/lib/auth";
import { inteiro, parseNumero, texto } from "@/lib/format";

export async function salvarContrato(f: FormData) {
  const { supabase, user } = await getSessao();
  const id = texto(f.get("id"));
  const valor = parseNumero(f.get("valor")) ?? 0;
  const pct = parseNumero(f.get("comissao_percentual"));
  const comissaoInformada = parseNumero(f.get("valor_comissao"));
  const dados = {
    numero: texto(f.get("numero")),
    tipo: (texto(f.get("tipo")) ?? "venda") as "venda",
    negocio_id: texto(f.get("negocio_id")),
    imovel_id: texto(f.get("imovel_id")),
    cliente_id: texto(f.get("cliente_id")),
    proprietario_id: texto(f.get("proprietario_id")),
    corretor_id: texto(f.get("corretor_id")) ?? user.id,
    valor,
    comissao_percentual: pct,
    valor_comissao: comissaoInformada ?? (pct != null ? Math.round(valor * pct) / 100 : null),
    comissao_paga: f.get("comissao_paga") === "on",
    data_assinatura: texto(f.get("data_assinatura")),
    inicio_vigencia: texto(f.get("inicio_vigencia")),
    fim_vigencia: texto(f.get("fim_vigencia")),
    dia_vencimento: inteiro(f.get("dia_vencimento")),
    indice_reajuste: texto(f.get("indice_reajuste")),
    status: (texto(f.get("status")) ?? "rascunho") as "rascunho",
    observacoes: texto(f.get("observacoes")),
  };
  if (id) {
    const { error } = await supabase.from("contratos").update(dados).eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath(`/contratos/${id}`);
    revalidatePath("/contratos");
    return;
  }
  if (!dados.numero) {
    const { count } = await supabase.from("contratos").select("id", { count: "exact", head: true });
    dados.numero = `ESS-${new Date().getFullYear()}-${String((count ?? 0) + 1).padStart(4, "0")}`;
  }
  const { data, error } = await supabase.from("contratos").insert(dados).select("id").single();
  if (error) throw new Error(error.message);
  if (dados.negocio_id)
    await supabase.from("interacoes").insert({ negocio_id: dados.negocio_id, contato_id: dados.cliente_id, autor_id: user.id, tipo: "contrato", texto: `Contrato ${dados.numero} gerado.` });
  revalidatePath("/contratos");
  redirect(`/contratos/${data.id}`);
}

export async function alterarStatusContrato(f: FormData) {
  const { supabase } = await getSessao();
  const id = String(f.get("id"));
  const campos: Record<string, unknown> = {};
  if (f.get("status")) campos.status = f.get("status");
  if (f.get("comissao_paga")) campos.comissao_paga = f.get("comissao_paga") === "true";
  await supabase.from("contratos").update(campos).eq("id", id);
  revalidatePath(`/contratos/${id}`);
  revalidatePath("/contratos");
}

export async function excluirContrato(f: FormData) {
  const { supabase } = await getSessao();
  await supabase.from("contratos").delete().eq("id", String(f.get("id")));
  revalidatePath("/contratos");
  redirect("/contratos");
}
