"use server";

import { revalidatePath } from "next/cache";
import { api, corpoDe, ErroApi } from "@/lib/api";

type Estado = { ok?: string; erro?: string };

/** Erros da API viram mensagem no formulário; o resto (ex.: redirecionar ao login) segue adiante. */
function comoEstado(e: unknown): Estado {
  if (e instanceof ErroApi) return { erro: e.message };
  throw e;
}

export async function criarUsuario(_: Estado, f: FormData): Promise<Estado> {
  try {
    const r = await api<{ ok: string }>("/equipe", { metodo: "POST", corpo: corpoDe(f) });
    revalidatePath("/equipe");
    return { ok: r.ok };
  } catch (e) {
    return comoEstado(e);
  }
}

export async function atualizarMembro(f: FormData) {
  await api(`/equipe/${String(f.get("id"))}`, { metodo: "PATCH", corpo: corpoDe(f) });
  revalidatePath("/equipe");
}

export async function aprovarMembro(f: FormData) {
  await api(`/equipe/${String(f.get("id"))}/aprovar`, { metodo: "POST", corpo: corpoDe(f) });
  revalidatePath("/equipe");
}

export async function atualizarPerfil(_: Estado, f: FormData): Promise<Estado> {
  try {
    const r = await api<{ ok: string }>("/me", { metodo: "PATCH", corpo: corpoDe(f) });
    revalidatePath("/", "layout");
    return { ok: r.ok };
  } catch (e) {
    return comoEstado(e);
  }
}
