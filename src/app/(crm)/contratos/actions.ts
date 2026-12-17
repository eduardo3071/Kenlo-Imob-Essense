"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api, corpoDe } from "@/lib/api";

export async function salvarContrato(f: FormData) {
  const id = String(f.get("id") ?? "").trim();
  if (id) {
    await api(`/contratos/${id}`, { metodo: "PATCH", corpo: corpoDe(f) });
    revalidatePath(`/contratos/${id}`);
    revalidatePath("/contratos");
    return;
  }
  const r = await api<{ id: string }>("/contratos", { metodo: "POST", corpo: corpoDe(f) });
  revalidatePath("/contratos");
  redirect(`/contratos/${r.id}`);
}

export async function alterarStatusContrato(f: FormData) {
  const id = String(f.get("id"));
  await api(`/contratos/${id}/status`, { metodo: "PATCH", corpo: { status: f.get("status") ?? "", comissao_paga: f.get("comissao_paga") ?? "" } });
  revalidatePath(`/contratos/${id}`);
  revalidatePath("/contratos");
}

export async function excluirContrato(f: FormData) {
  await api(`/contratos/${String(f.get("id"))}`, { metodo: "DELETE" });
  revalidatePath("/contratos");
  redirect("/contratos");
}
