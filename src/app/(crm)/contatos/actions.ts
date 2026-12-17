"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api, corpoDe } from "@/lib/api";

export async function salvarContato(f: FormData) {
  const id = String(f.get("id") ?? "").trim();
  if (id) {
    await api(`/contatos/${id}`, { metodo: "PATCH", corpo: corpoDe(f) });
    revalidatePath(`/contatos/${id}`);
    revalidatePath("/contatos");
    return;
  }
  const r = await api<{ id: string; negocio_id: string | null }>("/contatos", { metodo: "POST", corpo: corpoDe(f) });
  if (r.negocio_id) revalidatePath("/funil");
  revalidatePath("/contatos");
  redirect(`/contatos/${r.id}`);
}

export async function excluirContato(f: FormData) {
  await api(`/contatos/${String(f.get("id"))}`, { metodo: "DELETE" });
  revalidatePath("/contatos");
  redirect("/contatos");
}

export async function adicionarInteracao(f: FormData) {
  const r = await api<{ ok: boolean; contato_id?: string | null; negocio_id?: string | null }>("/interacoes", { metodo: "POST", corpo: corpoDe(f) });
  if (r.contato_id) revalidatePath(`/contatos/${r.contato_id}`);
  if (r.negocio_id) revalidatePath(`/funil/${r.negocio_id}`);
}

export async function alterarTemperatura(f: FormData) {
  const id = String(f.get("id"));
  await api(`/contatos/${id}/temperatura`, { metodo: "PATCH", corpo: { temperatura: f.get("temperatura") } });
  revalidatePath(`/contatos/${id}`);
  revalidatePath("/contatos");
}
