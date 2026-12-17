import { ApiBearerAuth, ApiBody, ApiTags } from "@nestjs/swagger";
import { Body, Controller, Get, Headers, HttpCode, HttpException, Post, Query, Res } from "@nestjs/common";
import type { Response } from "express";
import { timingSafeEqual } from "node:crypto";
import { type Entrada, receber } from "../comum/integracoes";
import { Publica } from "../comum/sessao";
import { SupabaseService } from "../comum/supabase.service";

/** Entrada de leads do site, pedidos do WhatsApp (n8n) e status do Portal da Equipe. */
@Publica()
@ApiTags("Leads (integrações)")
@Controller("leads")
export class LeadsController {
  constructor(private readonly supabase: SupabaseService) {}

  /** Abrir o endereço no navegador só mostra que a API está no ar; os dados chegam por POST. */
  @Get()
  status() {
    return {
      ok: true,
      api: "Entrada de leads do CRM Essense",
      como_usar: "Envie os dados com POST e o cabeçalho Authorization: Bearer <LEADS_API_TOKEN>. Abrir no navegador não envia nada.",
      token_configurado: Boolean(process.env.LEADS_API_TOKEN),
    };
  }

  @Post()
  @HttpCode(200)
  @ApiBearerAuth("token-leads")
  @ApiBody({
    schema: {
      type: "object",
      description: "Um item, ou um lote { itens: [...] } (até 200).",
      example: { nome: "Maria Silva", telefone: "(27) 99999-0000", email: "maria@exemplo.com", mensagem: "Quero visitar", codigo_imovel: "AP0123", origem: "Site", fonte: "site", id_externo: "form-123", assunto: "interesse" },
    },
  })
  async receber(
    @Res({ passthrough: true }) res: Response,
    @Headers("authorization") auth: string | undefined, @Query("token") tokenUrl: string | undefined, @Body() corpo: Record<string, unknown>) {
    const esperado = process.env.LEADS_API_TOKEN;
    const recebido = (auth ?? "").replace(/^Bearer\s+/i, "") || tokenUrl || "";
    const a = Buffer.from(recebido);
    const b = Buffer.from(esperado ?? "");
    if (!esperado || a.length !== b.length || !timingSafeEqual(a, b)) throw new HttpException({ erro: "Não autorizado" }, 401);
    if (!corpo || typeof corpo !== "object") throw new HttpException({ erro: "Corpo inválido" }, 400);

    // Aceita um item ou vários: { itens: [...] } (usado pela sincronização do n8n).
    const varios = Array.isArray(corpo.itens);
    const lista = varios ? (corpo.itens as Record<string, unknown>[]).slice(0, 200) : [corpo];
    const db = this.supabase.admin();
    const resultados: Record<string, unknown>[] = [];
    for (const item of lista) {
      try {
        resultados.push(await receber(db, ler(item)));
      } catch (e) {
        resultados.push({ ok: false, id_externo: ler(item).id_externo, erro: e instanceof Error ? e.message : "Falha" });
      }
    }
    if (!varios) {
      const r = resultados[0] as { ok: boolean; erro?: string };
      if (!r.ok) throw new HttpException({ erro: r.erro }, r.erro?.startsWith("Informe") ? 422 : 500);
      res.status(201);
      return r;
    }
    return { ok: true, resultados };
  }
}

function ler(corpo: Record<string, unknown>): Entrada {
  const s = (k: string) => {
    const v = corpo[k];
    if (typeof v === "number") return String(v);
    return typeof v === "string" && v.trim() ? v.trim().slice(0, 2000) : null;
  };
  const b = (k: string) => (typeof corpo[k] === "boolean" ? (corpo[k] as boolean) : corpo[k] === "true" ? true : corpo[k] === "false" ? false : null);
  return {
    nome: s("nome") ?? s("name"),
    telefone: s("telefone") ?? s("phone") ?? s("whatsapp"),
    email: s("email"),
    cpf: s("cpf"),
    mensagem: s("mensagem") ?? s("message") ?? s("resumo"),
    codigo_imovel: s("codigo_imovel") ?? s("imovel"),
    interesse: s("interesse"),
    origem: s("origem"),
    fonte: s("fonte"),
    id_externo: s("id_externo"),
    assunto: s("assunto"),
    status: s("status"),
    responsavel: s("responsavel"),
    observacao: s("observacao"),
    criar_negocio: b("criar_negocio"),
    criar_tarefa: b("criar_tarefa"),
  };
}
