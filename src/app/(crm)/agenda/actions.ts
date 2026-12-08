"use server";

import { revalidatePath } from "next/cache";
import { getSessao } from "@/lib/auth";
import { inteiro, localParaISO, texto } from "@/lib/format";

function revalidar(contatoId?: string | null, negocioId?: string | null) {
  revalidatePath("/agenda");
  revalidatePath("/");
  if (contatoId) revalidatePath(`/contatos/${contatoId}`);
  if (negocioId) revalidatePath(`/funil/${negocioId}`);
}

export async function salvarAtividade(f: FormData) {
  const { supabase, user } = await getSessao();
  const id = texto(f.get("id"));
  const dados = {
    tipo: (texto(f.get("tipo")) ?? "tarefa") as "tarefa",
    titulo: texto(f.get("titulo")) ?? "Atividade",
    descricao: texto(f.get("descricao")),
    data_hora: localParaISO(f.get("data_hora")) ?? new Date().toISOString(),
    duracao_min: inteiro(f.get("duracao_min")) ?? 60,
    contato_id: texto(f.get("contato_id")),
    imovel_id: texto(f.get("imovel_id")),
    negocio_id: texto(f.get("negocio_id")),
    corretor_id: texto(f.get("corretor_id")) ?? user.id,
  };
  const { error } = id ? await supabase.from("atividades").update(dados).eq("id", id) : await supabase.from("atividades").insert(dados);
  if (error) throw new Error(error.message);
  revalidar(dados.contato_id, dados.negocio_id);
}

export async function alternarConclusao(f: FormData) {
  const { supabase, user } = await getSessao();
  const id = String(f.get("id"));
  const concluida = f.get("concluida") === "true";
  const { data: a } = await supabase.from("atividades").update({ concluida }).eq("id", id).select("contato_id, negocio_id, titulo, tipo").single();
  if (a && concluida && (a.contato_id || a.negocio_id)) {
    await supabase.from("interacoes").insert({ contato_id: a.contato_id, negocio_id: a.negocio_id, autor_id: user.id, tipo: a.tipo, texto: `Atividade concluída: ${a.titulo}` });
  }
  revalidar(a?.contato_id, a?.negocio_id);
}

export async function excluirAtividade(f: FormData) {
  const { supabase } = await getSessao();
  const { data: a } = await supabase.from("atividades").delete().eq("id", String(f.get("id"))).select("contato_id, negocio_id").maybeSingle();
  revalidar(a?.contato_id, a?.negocio_id);
}
