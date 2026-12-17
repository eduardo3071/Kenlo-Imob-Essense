import { Injectable, InternalServerErrorException } from "@nestjs/common";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Acesso ao Supabase.
 * - porUsuario(token): age COMO o usuário logado (o RLS do banco continua valendo).
 * - admin(): Secret key, só para integrações (leads, Kenlo) e gestão de usuários.
 */
@Injectable()
export class SupabaseService {
  readonly url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  private readonly publishable =
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";
  private readonly secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  private adminClient?: SupabaseClient;

  configurado() {
    return Boolean(this.url && this.publishable);
  }

  secretConfigurada() {
    return Boolean(this.secret);
  }

  porUsuario(token: string): SupabaseClient {
    if (!this.configurado()) throw new InternalServerErrorException("SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY não configuradas na API.");
    return createClient(this.url, this.publishable, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
  }

  /** Login com e-mail e senha (Supabase Auth). Usado pelo Swagger para obter o token. */
  async entrar(email: string, senha: string) {
    if (!this.configurado()) throw new InternalServerErrorException("SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY não configuradas na API.");
    const cliente = createClient(this.url, this.publishable, { auth: { persistSession: false, autoRefreshToken: false } });
    return cliente.auth.signInWithPassword({ email, password: senha });
  }

  /** Troca a senha do próprio usuário (Supabase Auth, com o token dele; não precisa da Secret key). */
  async trocarSenha(token: string, senha: string) {
    const r = await fetch(`${this.url}/auth/v1/user`, {
      method: "PUT",
      headers: { apikey: this.publishable, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ password: senha }),
    });
    if (!r.ok) {
      const j = (await r.json().catch(() => ({}))) as { msg?: string; message?: string };
      throw new Error(j.msg || j.message || `Falha ao trocar a senha (HTTP ${r.status}).`);
    }
  }

  admin(): SupabaseClient {
    if (!this.secret) throw new InternalServerErrorException("SUPABASE_SECRET_KEY não configurada na API.");
    this.adminClient ??= createClient(this.url, this.secret, { auth: { persistSession: false, autoRefreshToken: false } });
    return this.adminClient;
  }
}
