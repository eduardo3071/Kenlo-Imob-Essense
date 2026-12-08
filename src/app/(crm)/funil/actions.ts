"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessao } from "@/lib/auth";
import { parseNumero, texto } from "@/lib/format";

function revalidar(id?: string | null, contatoId?: string | null) {
  revalidatePath("/funil");
  revalidatePath("/");
  if (id) revalidatePath(`/funil/${id}`);
  if (contatoId) revalidatePath(`/contatos/${contatoId}`);
}

export async function salvarNegocio(f: FormData) {
  const { supabase, user } = await getSessao();
  const id = texto(f.get("id"));
  const dados = {
    titulo: texto(f.get("titulo")) ?? "Negócio",
    contato_id: texto(f.get("contato_id")),
    imovel_id: texto(f.get("imovel_id")),
    corretor_id: texto(f.get("corretor_id")) ?? user.id,
    etapa_id: texto(f.get("etapa_id")),
    tipo: (texto(f.get("tipo")) ?? "venda") as "venda",
    valor: parseNumero(f.get("valor")),
    previsao_fechamento: texto(f.get("previsao_fechamento")),
    observacoes: texto(f.get("observacoes")),
  };
  if (!dados.etapa_id) {
    const { data: etapa } = await supabase.from("etapas_funil").select("id").order("ordem").limit(1).maybeSingle();
    dados.etapa_id = etapa?.id ?? null;
  }
  if (id) {
    const { error } = await supabase.from("negocios").update(dados).eq("id", id);
    if (error) throw new Error(error.message);
    revalidar(id, dados.contato_id);
    return;
  }
  const { data, error } = await supabase.from("negocios").insert(dados).select("id").single();
  if (error) throw new Error(error.message);
  await supabase.from("interacoes").insert({ negocio_id: data.id, contato_id: dados.contato_id, autor_id: user.id, tipo: "sistema", texto: `Negócio criado: ${dados.titulo}` });
  revalidar(data.id, dados.contato_id);
  if (f.get("abrir") === "1") redirect(`/funil/${data.id}`);
}

/** Usado pelo quadro (arrastar e soltar). */
export async function moverNegocio(id: string, etapaId: string) {
  const { supabase, user } = await getSessao();
  const { data: etapa } = await supabase.from("etapas_funil").select("nome").eq("id", etapaId).single();
  const { data: neg, error } = await supabase.from("negocios").update({ etapa_id: etapaId }).eq("id", id).select("contato_id").single();
  if (error) throw new Error(error.message);
  await supabase.from("interacoes").insert({ negocio_id: id, contato_id: neg.contato_id, autor_id: user.id, tipo: "etapa", texto: `Movido para a etapa "${etapa?.nome}".` });
  revalidar(id, neg.contato_id);
}

export async function moverNegocioForm(f: FormData) {
  await moverNegocio(String(f.get("id")), String(f.get("etapa_id")));
}

export async function finalizarNegocio(f: FormData) {
  const { supabase, user } = await getSessao();
  const id = String(f.get("id"));
  const status = String(f.get("status")) as "ganho" | "perdido" | "aberto";
  const motivo = texto(f.get("motivo_perda"));
  const { data: neg, error } = await supabase
    .from("negocios")
    .update({ status, motivo_perda: status === "perdido" ? motivo : null, fechado_em: status === "aberto" ? null : new Date().toISOString() })
    .eq("id", id)
    .select("contato_id, imovel_id, tipo")
    .single();
  if (error) throw new Error(error.message);

  const msg = status === "ganho" ? "Negócio GANHO 🎉" : status === "perdido" ? `Negócio perdido${motivo ? `: ${motivo}` : ""}` : "Negócio reaberto";
  await supabase.from("interacoes").insert({ negocio_id: id, contato_id: neg.contato_id, autor_id: user.id, tipo: "status", texto: msg });

  if (status === "ganho") {
    if (neg.contato_id) await supabase.from("contatos").update({ tipo: "cliente" }).eq("id", neg.contato_id).eq("tipo", "lead");
    if (neg.imovel_id) await supabase.from("imoveis").update({ status: neg.tipo === "locacao" ? "alugado" : "vendido" }).eq("id", neg.imovel_id);
    revalidatePath("/imoveis");
  }
  revalidar(id, neg.contato_id);
}

export async function excluirNegocio(f: FormData) {
  const { supabase } = await getSessao();
  const id = String(f.get("id"));
  await supabase.from("negocios").delete().eq("id", id);
  revalidar();
  redirect("/funil");
}
