import { createParamDecorator, ExecutionContext, SetMetadata } from "@nestjs/common";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile } from "./tipos";

export type Sessao = {
  user: { id: string; email: string | null };
  profile: Profile;
  isAdmin: boolean;
  /** Cliente do Supabase agindo como o usuário (RLS). */
  db: SupabaseClient;
  /** Token de acesso do usuário (para ações do próprio usuário no Supabase Auth). */
  token: string;
};

/** Rota sem login (usa outra forma de autorização, ex.: token de leads ou do cron). */
export const PUBLICA = "rota_publica";
export const Publica = () => SetMetadata(PUBLICA, true);

/** Só administradores e gerentes. */
export const SO_ADMIN = "so_admin";
export const SoAdmin = () => SetMetadata(SO_ADMIN, true);

/** Aceita contas ainda não aprovadas (tela "Aguardando aprovação"). */
export const ACEITA_INATIVO = "aceita_inativo";
export const AceitaInativo = () => SetMetadata(ACEITA_INATIVO, true);

export const SessaoAtual = createParamDecorator((_: unknown, ctx: ExecutionContext): Sessao => ctx.switchToHttp().getRequest().sessao);
