"use server";

import { revalidatePath } from "next/cache";
import { api, corpoDe } from "@/lib/api";

export async function salvarEtapa(f: FormData) {
  await api("/configuracoes/etapas", { metodo: "POST", corpo: corpoDe(f) });
  revalidatePath("/configuracoes");
  revalidatePath("/funil");
}

export async function excluirEtapa(f: FormData) {
  await api(`/configuracoes/etapas/${String(f.get("id"))}`, { metodo: "DELETE" });
  revalidatePath("/configuracoes");
  revalidatePath("/funil");
}
