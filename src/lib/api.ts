import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Cliente da API do CRM (NestJS, pasta backend/).
 * O Next.js só desenha as telas: todos os dados e regras passam pela API,
 * que recebe o token de acesso do usuário logado (Supabase Auth).
 */
// Sem API_URL: na Vercel usa a API de produção; no computador, a API local.
export const API_URL = (process.env.API_URL?.trim() || (process.env.VERCEL ? "https://essense-crm-api.vercel.app" : "http://localhost:4000")).replace(/\/+$/, "");

export class ErroApi extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function token() {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

type Opcoes = { metodo?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; corpo?: unknown; busca?: Record<string, string | string[] | undefined> };

/** Chama a API em nome do usuário. Sem sessão, manda para o login. */
export async function api<T = unknown>(caminho: string, { metodo = "GET", corpo, busca }: Opcoes = {}): Promise<T> {
  const t = await token();
  if (!t) redirect("/login");
  const url = new URL(API_URL + caminho);
  for (const [k, v] of Object.entries(busca ?? {})) if (typeof v === "string" && v !== "") url.searchParams.set(k, v);
  const ehForm = corpo instanceof FormData;
  const r = await fetch(url, {
    method: metodo,
    cache: "no-store",
    headers: { Authorization: `Bearer ${t}`, ...(corpo !== undefined && !ehForm ? { "Content-Type": "application/json" } : {}) },
    body: corpo === undefined ? undefined : ehForm ? corpo : JSON.stringify(corpo),
  });
  const dados = await r.json().catch(() => null);
  if (r.status === 401) redirect("/login");
  if (!r.ok) {
    const m = dados?.erro ?? dados?.message;
    throw new ErroApi(Array.isArray(m) ? m.join(" ") : m || `Erro ${r.status} na API do CRM.`, r.status);
  }
  return dados as T;
}

/** FormData do formulário -> objeto JSON (campos repetidos viram lista; arquivos ficam de fora). */
export function corpoDe(f: FormData) {
  const o: Record<string, unknown> = {};
  for (const k of new Set(f.keys())) {
    if (k.startsWith("$ACTION")) continue;
    const vals = f.getAll(k).filter((v) => typeof v === "string");
    if (vals.length) o[k] = vals.length > 1 ? vals : vals[0];
  }
  return o;
}

/** Mensagem amigável para os formulários com estado ({ erro }). */
export const mensagemErro = (e: unknown, padrao = "Não foi possível concluir.") => (e instanceof Error && e.message ? e.message : padrao);

/** Ficha de um registro: devolve null quando não existe (para usar com notFound()). */
export async function apiFicha<T>(caminho: string): Promise<T | null> {
  try {
    return await api<T>(caminho);
  } catch (e) {
    if (e instanceof ErroApi && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}
