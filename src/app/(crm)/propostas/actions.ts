"use server";

import { revalidatePath } from "next/cache";
import { api, corpoDe } from "@/lib/api";

type Resposta = { id: string; negocio_id: string | null };

function revalidar(negocioId?: string | null) {
  revalidatePath("/propostas");
  if (negocioId) revalidatePath(`/funil/${negocioId}`);
}

export async function salvarProposta(f: FormData) {
  const id = String(f.get("id") ?? "").trim();
  const r = id
    ? await api<Resposta>(`/propostas/${id}`, { metodo: "PATCH", corpo: corpoDe(f) })
    : await api<Resposta>("/propostas", { metodo: "POST", corpo: corpoDe(f) });
  revalidar(r.negocio_id);
}

export async function alterarStatusProposta(f: FormData) {
  const r = await api<Resposta>(`/propostas/${String(f.get("id"))}/status`, { metodo: "POST", corpo: { status: f.get("status") } });
  revalidar(r.negocio_id);
}

export async function excluirProposta(f: FormData) {
  const r = await api<Resposta>(`/propostas/${String(f.get("id"))}`, { metodo: "DELETE" });
  revalidar(r.negocio_id);
}
