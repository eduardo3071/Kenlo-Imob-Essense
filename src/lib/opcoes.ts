import "server-only";
import { getSessao } from "@/lib/auth";
import type { Etapa } from "@/lib/types";

/** Listas usadas nos selects dos formulários. */
export async function getOpcoes() {
  const { supabase } = await getSessao();
  const [contatos, imoveis, etapas] = await Promise.all([
    supabase.from("contatos").select("id,nome,telefone").order("nome").limit(1000),
    supabase.from("imoveis").select("id,codigo,titulo,bairro").neq("status", "inativo").order("titulo").limit(1000),
    supabase.from("etapas_funil").select("*").order("ordem"),
  ]);
  return {
    contatos: (contatos.data ?? []).map((c) => ({ id: c.id as string, rotulo: `${c.nome}${c.telefone ? ` · ${c.telefone}` : ""}` })),
    imoveis: (imoveis.data ?? []).map((i) => ({
      id: i.id as string,
      rotulo: `${i.codigo ? `${i.codigo} · ` : ""}${i.titulo}${i.bairro ? ` (${i.bairro})` : ""}`,
    })),
    etapas: (etapas.data ?? []) as Etapa[],
  };
}
