"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api, corpoDe } from "@/lib/api";

type Resposta = { id: string; contato_id?: string | null; imovel_id?: string | null };

function revalidar(id?: string | null, contatoId?: string | null) {
  revalidatePath("/funil");
  revalidatePath("/");
  if (id) revalidatePath(`/funil/${id}`);
  if (contatoId) revalidatePath(`/contatos/${contatoId}`);
}

export async function salvarNegocio(f: FormData) {
  const id = String(f.get("id") ?? "").trim();
  const r = id
    ? await api<Resposta>(`/negocios/${id}`, { metodo: "PATCH", corpo: corpoDe(f) })
    : await api<Resposta>("/negocios", { metodo: "POST", corpo: corpoDe(f) });
  revalidar(r.id, r.contato_id);
  if (!id && f.get("abrir") === "1") redirect(`/funil/${r.id}`);
}

/** Usado pelo quadro (arrastar e soltar). */
export async function moverNegocio(id: string, etapaId: string) {
  const r = await api<Resposta>(`/negocios/${id}/mover`, { metodo: "POST", corpo: { etapa_id: etapaId } });
  revalidar(id, r.contato_id);
}

export async function moverNegocioForm(f: FormData) {
  await moverNegocio(String(f.get("id")), String(f.get("etapa_id")));
}

export async function finalizarNegocio(f: FormData) {
  const id = String(f.get("id"));
  const r = await api<Resposta>(`/negocios/${id}/finalizar`, { metodo: "POST", corpo: { status: f.get("status"), motivo_perda: f.get("motivo_perda") } });
  if (f.get("status") === "ganho") revalidatePath("/imoveis");
  revalidar(id, r.contato_id);
}

export async function excluirNegocio(f: FormData) {
  await api(`/negocios/${String(f.get("id"))}`, { metodo: "DELETE" });
  revalidar();
  redirect("/funil");
}
