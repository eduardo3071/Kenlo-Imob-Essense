"use server";

import { revalidatePath } from "next/cache";
import { api, corpoDe, ErroApi } from "@/lib/api";

type Estado = { ok?: string; erro?: string };

export async function salvarFeed(f: FormData) {
  await api("/configuracoes/feed", { metodo: "PUT", corpo: { url: f.get("url") } });
  revalidatePath("/configuracoes");
}

/** Sincroniza o Kenlo: com o arquivo enviado (CSV ou XML) ou baixando o feed configurado. */
export async function sincronizarAgora(_: Estado, f: FormData): Promise<Estado> {
  try {
    const envio = new FormData();
    const arquivo = f.get("arquivo");
    if (arquivo instanceof File && arquivo.size > 0) {
      if (arquivo.size > 4 * 1024 * 1024) return { erro: "O arquivo passa de 4 MB. Use a URL do feed ou divida a planilha." };
      envio.append("arquivo", arquivo, arquivo.name);
    }
    if (f.get("inativar") === "on") envio.append("inativar", "on");
    const r = await api<{ ok: string }>("/kenlo/sincronizar", { metodo: "POST", corpo: envio });
    revalidatePath("/imoveis");
    revalidatePath("/configuracoes");
    return { ok: r.ok };
  } catch (e) {
    if (e instanceof ErroApi) return { erro: e.message };
    throw e;
  }
}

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
