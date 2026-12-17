import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { BadRequestException, Body, Controller, Get, HttpCode, Patch, Post, Query, UnauthorizedException } from "@nestjs/common";
import { ApiBody } from "@nestjs/swagger";
import { AceitaInativo, Publica, type Sessao, SessaoAtual } from "../comum/sessao";
import { SupabaseService } from "../comum/supabase.service";
import type { Etapa, Profile } from "../comum/tipos";
import { type Corpo, limparBusca, parseNumero, texto } from "../comum/util";

@ApiTags("Sessão, equipe e busca")
@ApiBearerAuth()
@Controller()
export class GeralController {
  constructor(private readonly supabase: SupabaseService) {}

  /** Mostra se a API está no ar e qual versão (commit) a Vercel publicou. */
  @Get("saude")
  @Publica()
  saude() {
    return {
      ok: true,
      api: "CRM Essense",
      versao: (process.env.VERCEL_GIT_COMMIT_SHA ?? "local").slice(0, 7),
      supabase_configurado: this.supabase.configurado(),
      secret_configurada: this.supabase.secretConfigurada(),
      leads_token_configurado: Boolean(process.env.LEADS_API_TOKEN),
      cron_configurado: Boolean(process.env.CRON_SECRET),
      node: process.version,
    };
  }

  /**
   * Entrar com e-mail e senha do CRM e receber o token de acesso.
   * No Swagger: rode esta rota, copie o access_token e clique em "Authorize".
   */
  @Post("auth/login")
  @Publica()
  @HttpCode(200)
  @ApiBody({ schema: { type: "object", required: ["email", "senha"], properties: { email: { type: "string" }, senha: { type: "string", format: "password" } } } })
  async login(@Body() f: Corpo) {
    const { data, error } = await this.supabase.entrar(String(f.email ?? "").trim(), String(f.senha ?? ""));
    if (error || !data.session) throw new UnauthorizedException("E-mail ou senha incorretos.");
    return { access_token: data.session.access_token, expires_in: data.session.expires_in, token_type: "bearer" };
  }

  /** Usuário logado e perfil (também para contas ainda não aprovadas). */
  @Get("me")
  @AceitaInativo()
  me(@SessaoAtual() s: Sessao) {
    return { user: s.user, profile: s.profile, isAdmin: s.isAdmin, secretConfigurada: this.supabase.secretConfigurada() };
  }

  /** Meu perfil (e troca de senha). */
  @Patch("me")
  async atualizarMe(@SessaoAtual() { db, user, token }: Sessao, @Body() f: Corpo) {
    const { error } = await db
      .from("profiles")
      .update({ nome: texto(f.nome) ?? "", telefone: texto(f.telefone), creci: texto(f.creci), meta_mensal: parseNumero(f.meta_mensal) ?? 0 })
      .eq("id", user.id);
    if (error) throw new BadRequestException(error.message);
    const senha = String(f.senha ?? "");
    if (senha) {
      if (senha.length < 8) throw new BadRequestException("A nova senha precisa ter ao menos 8 caracteres.");
      await this.supabase.trocarSenha(token, senha).catch((e: Error) => {
        throw new BadRequestException(e.message);
      });
    }
    return { ok: senha ? "Perfil e senha atualizados." : "Perfil atualizado." };
  }

  /** Equipe (perfis) para selects e nomes. */
  @Get("equipe")
  async equipe(@SessaoAtual() { db }: Sessao) {
    const { data } = await db.from("profiles").select("*").order("nome");
    return (data ?? []) as Profile[];
  }

  /** Listas usadas nos selects dos formulários. */
  @Get("opcoes")
  async opcoes(@SessaoAtual() { db }: Sessao) {
    const [contatos, imoveis, etapas] = await Promise.all([
      db.from("contatos").select("id,nome,telefone").order("nome").limit(1000),
      db.from("imoveis").select("id,codigo,titulo,bairro").neq("status", "inativo").order("titulo").limit(1000),
      db.from("etapas_funil").select("*").order("ordem"),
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

  /** Busca global (contatos, imóveis e negócios). */
  @Get("busca")
  async busca(@SessaoAtual() { db }: Sessao, @Query("q") q?: string) {
    const termo = limparBusca(q);
    if (!termo) return { termo, contatos: [], imoveis: [], negocios: [] };
    const [contatos, imoveis, negocios] = await Promise.all([
      db.from("contatos").select("*").or(`nome.ilike.%${termo}%,email.ilike.%${termo}%,telefone.ilike.%${termo}%,cpf_cnpj.ilike.%${termo}%`).limit(20),
      db.from("imoveis").select("*").or(`codigo.ilike.%${termo}%,titulo.ilike.%${termo}%,bairro.ilike.%${termo}%,endereco.ilike.%${termo}%`).limit(12),
      db.from("negocios").select("id,titulo,status").ilike("titulo", `%${termo}%`).limit(20),
    ]);
    return { termo, contatos: contatos.data ?? [], imoveis: imoveis.data ?? [], negocios: negocios.data ?? [] };
  }
}
