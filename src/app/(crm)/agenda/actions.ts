"use server";

import { revalidatePath } from "next/cache";
import { api, corpoDe } from "@/lib/api";

type Resposta = { id: string; contato_id: string | null; negocio_id: string | null };

function revalidar(contatoId?: string | null, negocioId?: string | null) {
  revalidatePath("/agenda");
  revalidatePath("/");
  if (contatoId) revalidatePath(`/contatos/${contatoId}`);
  if (negocioId) revalidatePath(`/funil/${negocioId}`);
}

export async function salvarAtividade(f: FormData) {
  const id = String(f.get("id") ?? "").trim();
  const r = id
    ? await api<Resposta>(`/atividades/${id}`, { metodo: "PATCH", corpo: corpoDe(f) })
    : await api<Resposta>("/atividades", { metodo: "POST", corpo: corpoDe(f) });
  revalidar(r.contato_id, r.negocio_id);
}

export async function alternarConclusao(f: FormData) {
  const r = await api<Resposta>(`/atividades/${String(f.get("id"))}/conclusao`, { metodo: "POST", corpo: { concluida: f.get("concluida") === "true" } });
  revalidar(r.contato_id, r.negocio_id);
}

export async function excluirAtividade(f: FormData) {
  const r = await api<Resposta>(`/atividades/${String(f.get("id"))}`, { metodo: "DELETE" });
  revalidar(r.contato_id, r.negocio_id);
}
