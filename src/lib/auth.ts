import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { api } from "@/lib/api";
import type { Profile } from "@/lib/types";

type Me = { user: { id: string; email: string | null }; profile: Profile; isAdmin: boolean; secretConfigurada: boolean };

/** Usuário logado + perfil (vem da API). Redireciona para o login se não houver sessão. */
export const getSessao = cache(async () => {
  const me = await api<Me>("/me");
  // Conta criada por "Solicitar acesso" ou desativada: fica fora do CRM.
  if (!me.profile.ativo) redirect("/aguardando");
  return me;
});

/** Para a tela de espera: não redireciona contas inativas. */
export const getMe = cache(() => api<Me>("/me"));

/** Lista da equipe para selects e nomes. */
export const getEquipe = cache(() => api<Profile[]>("/equipe"));
