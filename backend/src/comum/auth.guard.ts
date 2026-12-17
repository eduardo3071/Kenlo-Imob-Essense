import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { ACEITA_INATIVO, PUBLICA, SO_ADMIN, type Sessao } from "./sessao";
import { SupabaseService } from "./supabase.service";
import type { Profile } from "./tipos";

/**
 * Todas as rotas exigem o token de acesso do Supabase Auth (Authorization: Bearer ...),
 * que o site do CRM envia em nome do usuário logado.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly supabase: SupabaseService,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const alvo = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLICA, alvo)) return true;

    const req = ctx.switchToHttp().getRequest<Request & { sessao?: Sessao }>();
    const token = (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "").trim();
    if (!token) throw new UnauthorizedException("Faça login para continuar.");

    const db = this.supabase.porUsuario(token);
    // Confere a assinatura do token (com as chaves públicas do Supabase, sem ida ao servidor quando possível).
    let user: { id: string; email: string | null } | null = null;
    try {
      const { data, error } = await db.auth.getClaims(token);
      const claims = data?.claims;
      if (!error && claims?.sub) user = { id: claims.sub, email: (claims.email as string | undefined) ?? null };
    } catch (e) {
      // Se a verificação local falhar (ex.: criptografia indisponível), confere o token no próprio Supabase.
      console.warn("getClaims falhou, usando getUser:", e instanceof Error ? e.message : e);
      const { data } = await db.auth.getUser(token);
      if (data.user) user = { id: data.user.id, email: data.user.email ?? null };
    }
    if (!user) throw new UnauthorizedException("Sessão expirada. Entre de novo.");

    const { data: perfil } = await db.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>();
    const profile: Profile = perfil ?? {
      id: user.id,
      nome: user.email?.split("@")[0] ?? "Usuário",
      email: user.email ?? null,
      telefone: null,
      creci: null,
      cargo: "corretor",
      ativo: false,
      meta_mensal: 0,
      created_at: new Date().toISOString(),
    };
    const isAdmin = Boolean(perfil?.ativo) && (profile.cargo === "admin" || profile.cargo === "gerente");
    req.sessao = { user, profile, isAdmin, db, token };

    if (!perfil?.ativo && !this.reflector.getAllAndOverride<boolean>(ACEITA_INATIVO, alvo))
      throw new ForbiddenException("Seu acesso ainda não foi liberado por um administrador.");
    if (this.reflector.getAllAndOverride<boolean>(SO_ADMIN, alvo) && !isAdmin)
      throw new ForbiddenException("Apenas administradores e gerentes podem fazer isso.");
    return true;
  }
}
