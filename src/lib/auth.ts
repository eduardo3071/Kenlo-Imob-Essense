import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/** Usuário logado + perfil. Redireciona para o login se não houver sessão. */
export const getSessao = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: perfil } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>();
  const profile: Profile =
    perfil ??
    ({
      id: user.id,
      nome: user.email?.split("@")[0] ?? "Usuário",
      email: user.email ?? null,
      telefone: null,
      creci: null,
      cargo: "corretor",
      ativo: true,
      meta_mensal: 0,
      created_at: new Date().toISOString(),
    } satisfies Profile);

  // Conta criada por "Solicitar acesso" ou desativada: fica fora do CRM.
  if (!perfil || !perfil.ativo) redirect("/aguardando");

  return { supabase, user, profile, isAdmin: profile.cargo === "admin" || profile.cargo === "gerente" };
});

export async function exigirAdmin() {
  const s = await getSessao();
  if (!s.isAdmin) throw new Error("Apenas administradores e gerentes podem fazer isso.");
  return s;
}

/** Lista de corretores ativos para selects. */
export const getEquipe = cache(async () => {
  const { supabase } = await getSessao();
  const { data } = await supabase.from("profiles").select("*").order("nome");
  return (data ?? []) as Profile[];
});
