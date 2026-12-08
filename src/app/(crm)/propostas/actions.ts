"use server";

import { revalidatePath } from "next/cache";
import { getSessao } from "@/lib/auth";
import { moeda, parseNumero, texto } from "@/lib/format";
import { ROTULOS } from "@/lib/format";

export async function salvarProposta(f: FormData) {
  const { supabase, user } = await getSessao();
  const id = texto(f.get("id"));
  const negocio_id = texto(f.get("negocio_id"));
  let contato_id = texto(f.get("contato_id"));
  let imovel_id = texto(f.get("imovel_id"));
  if (negocio_id && (!contato_id || !imovel_id)) {
    const { data: n } = await supabase.from("negocios").select("contato_id, imovel_id").eq("id", negocio_id).single();
    contato_id ??= n?.contato_id ?? null;
    imovel_id ??= n?.imovel_id ?? null;
  }
  const dados = {
    negocio_id,
    contato_id,
    imovel_id,
    valor: parseNumero(f.get("valor")) ?? 0,
    forma_pagamento: texto(f.get("forma_pagamento")),
    condicoes: texto(f.get("condicoes")),
    validade: texto(f.get("validade")),
    status: (texto(f.get("status")) ?? "enviada") as "enviada",
  };
  if (id) {
    const { error } = await supabase.from("propostas").update(dados).eq("id", id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("propostas").insert({ ...dados, created_by: user.id });
    if (error) throw new Error(error.message);
    if (negocio_id || contato_id)
      await supabase.from("interacoes").insert({ negocio_id, contato_id, autor_id: user.id, tipo: "proposta", texto: `Proposta registrada: ${moeda(dados.valor)}` });
  }
  revalidatePath("/propostas");
  if (negocio_id) revalidatePath(`/funil/${negocio_id}`);
}

export async function alterarStatusProposta(f: FormData) {
  const { supabase, user } = await getSessao();
  const id = String(f.get("id"));
  const status = String(f.get("status")) as keyof typeof ROTULOS.statusProposta;
  const { data: p } = await supabase.from("propostas").update({ status }).eq("id", id).select("negocio_id, contato_id, valor").single();
  if (p && (p.negocio_id || p.contato_id)) {
    await supabase.from("interacoes").insert({
      negocio_id: p.negocio_id,
      contato_id: p.contato_id,
      autor_id: user.id,
      tipo: "proposta",
      texto: `Proposta de ${moeda(p.valor)} marcada como "${ROTULOS.statusProposta[status]}".`,
    });
    if (status === "aceita" && p.negocio_id) await supabase.from("negocios").update({ valor: p.valor }).eq("id", p.negocio_id);
  }
  revalidatePath("/propostas");
  if (p?.negocio_id) revalidatePath(`/funil/${p.negocio_id}`);
}

export async function excluirProposta(f: FormData) {
  const { supabase } = await getSessao();
  const { data: p } = await supabase.from("propostas").delete().eq("id", String(f.get("id"))).select("negocio_id").maybeSingle();
  revalidatePath("/propostas");
  if (p?.negocio_id) revalidatePath(`/funil/${p.negocio_id}`);
}
