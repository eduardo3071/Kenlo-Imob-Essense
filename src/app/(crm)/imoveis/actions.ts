"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api, corpoDe } from "@/lib/api";

export async function salvarImovel(f: FormData) {
  const id = String(f.get("id") ?? "").trim();

  // Fotos novas vão para a API (Supabase Storage, bucket "imoveis"), uma por vez (limite de 4 MB por envio).
  const novasFotos: string[] = [];
  for (const arq of f.getAll("arquivos")) {
    if (!(arq instanceof File) || arq.size === 0) continue;
    if (arq.size > 4 * 1024 * 1024) throw new Error(`A foto ${arq.name} passa de 4 MB. Reduza o tamanho e envie de novo.`);
    const envio = new FormData();
    envio.append("arquivos", arq, arq.name);
    const { urls } = await api<{ urls: string[] }>("/imoveis/fotos", { metodo: "POST", corpo: envio });
    novasFotos.push(...urls);
  }

  const corpo = corpoDe(f);
  corpo.fotos = [
    ...String(f.get("fotos") ?? "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean),
    ...novasFotos,
  ];

  if (id) {
    await api(`/imoveis/${id}`, { metodo: "PATCH", corpo });
    revalidatePath(`/imoveis/${id}`);
    revalidatePath("/imoveis");
    return;
  }
  const r = await api<{ id: string }>("/imoveis", { metodo: "POST", corpo });
  revalidatePath("/imoveis");
  redirect(`/imoveis/${r.id}`);
}

export async function alterarStatusImovel(f: FormData) {
  const id = String(f.get("id"));
  await api(`/imoveis/${id}/status`, { metodo: "PATCH", corpo: { status: f.get("status") } });
  revalidatePath(`/imoveis/${id}`);
  revalidatePath("/imoveis");
}

export async function excluirImovel(f: FormData) {
  await api(`/imoveis/${String(f.get("id"))}`, { metodo: "DELETE" });
  revalidatePath("/imoveis");
  redirect("/imoveis");
}
