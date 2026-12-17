import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from "@nestjs/swagger";
import { BadRequestException, Body, Controller, Delete, Get, Headers, HttpException, Param, Post, Put, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { timingSafeEqual } from "node:crypto";
import { falhou } from "../comum/erro";
import { baixarFeed, sincronizarKenlo } from "../comum/kenlo";
import { importarCsvKenlo } from "../comum/kenlo-csv";
import { Publica, type Sessao, SessaoAtual, SoAdmin } from "../comum/sessao";
import { SupabaseService } from "../comum/supabase.service";
import { type Corpo, inteiro, marcado, texto } from "../comum/util";

@SoAdmin()
@ApiTags("Configurações (admin)")
@ApiBearerAuth()
@Controller("configuracoes")
export class ConfiguracoesController {
  @Get()
  async ler(@SessaoAtual() { db }: Sessao) {
    const [cfg, etapas, logs] = await Promise.all([
      db.from("configuracoes").select("valor").eq("chave", "kenlo_feed_url").maybeSingle(),
      db.from("etapas_funil").select("*").order("ordem"),
      db.from("importacoes").select("*").order("created_at", { ascending: false }).limit(10),
    ]);
    return { urlFeed: (cfg.data?.valor as string | null) ?? "", etapas: etapas.data ?? [], importacoes: logs.data ?? [] };
  }

  @Put("feed")
  async salvarFeed(@SessaoAtual() { db }: Sessao, @Body() f: Corpo) {
    const { error } = await db.from("configuracoes").upsert({ chave: "kenlo_feed_url", valor: texto(f.url), updated_at: new Date().toISOString() });
    falhou(error);
    return { ok: true };
  }

  /** Cria (sem id) ou atualiza uma etapa do funil. */
  @Post("etapas")
  async salvarEtapa(@SessaoAtual() { db }: Sessao, @Body() f: Corpo) {
    const id = texto(f.id);
    const dados = {
      nome: texto(f.nome) ?? "Etapa",
      ordem: inteiro(f.ordem) ?? 99,
      cor: texto(f.cor) ?? "#2A5546",
      probabilidade: Math.min(100, Math.max(0, inteiro(f.probabilidade) ?? 0)),
    };
    const { error } = id ? await db.from("etapas_funil").update(dados).eq("id", id) : await db.from("etapas_funil").insert(dados);
    falhou(error);
    return { ok: true };
  }

  @Delete("etapas/:id")
  async excluirEtapa(@SessaoAtual() { db }: Sessao, @Param("id") id: string) {
    const { count } = await db.from("negocios").select("id", { count: "exact", head: true }).eq("etapa_id", id).eq("status", "aberto");
    if (count) throw new BadRequestException("Esta etapa tem negócios em andamento. Mova-os antes de excluir.");
    const { error } = await db.from("etapas_funil").delete().eq("id", id);
    falhou(error);
    return { id };
  }
}

@ApiTags("Kenlo")
@ApiBearerAuth()
@Controller("kenlo")
export class KenloController {
  constructor(private readonly supabase: SupabaseService) {}

  /** Sincroniza agora: com arquivo (CSV ou XML) ou baixando o feed configurado. */
  @SoAdmin()
  @Post("sincronizar")
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: { arquivo: { type: "string", format: "binary", description: "CSV ou XML do Kenlo (opcional: sem arquivo, baixa o feed)" }, inativar: { type: "string", example: "on" } },
    },
  })
  @UseInterceptors(FileInterceptor("arquivo", { limits: { fileSize: 4 * 1024 * 1024 } }))
  async sincronizar(@SessaoAtual() { db }: Sessao, @UploadedFile() arquivo: Express.Multer.File | undefined, @Body() f: Corpo) {
    let xml: string;
    if (arquivo?.size) {
      const buf = arquivo.buffer.buffer.slice(arquivo.buffer.byteOffset, arquivo.buffer.byteOffset + arquivo.buffer.byteLength) as ArrayBuffer;
      const inicio = new TextDecoder("latin1").decode(buf.slice(0, 200)).trimStart();
      if (/\.(csv|txt)$/i.test(arquivo.originalname) || !inicio.startsWith("<")) {
        const r = await importarCsvKenlo(db, buf);
        return {
          ok:
            `Planilha importada: ${r.total} imóveis · ${r.criados} novos · ${r.atualizados} atualizados${r.erros ? ` · ${r.erros} com erro` : ""}` +
            ` · ${r.ligados} ligados ao corretor captador.` +
            (r.semCadastro.length ? ` Captadores sem usuário no CRM: ${r.semCadastro.join(", ")}.` : "") +
            " A planilha não traz fotos nem descrição: elas virão pelo feed XML ou pelo cadastro do imóvel.",
        };
      }
      xml = new TextDecoder("utf-8").decode(buf);
    } else {
      const { data } = await db.from("configuracoes").select("valor").eq("chave", "kenlo_feed_url").maybeSingle();
      const url = data?.valor || process.env.KENLO_FEED_URL;
      if (!url) throw new BadRequestException("Informe a URL do feed do Kenlo ou envie o arquivo XML.");
      xml = await baixarFeed(url);
    }
    const r = await sincronizarKenlo(db, xml, { inativarAusentes: marcado(f.inativar) });
    return {
      ok: `Formato ${r.formato}: ${r.total} imóveis lidos · ${r.criados} novos · ${r.atualizados} atualizados${r.erros ? ` · ${r.erros} com erro` : ""}.${r.mensagem ? ` ${r.mensagem}` : ""}`,
    };
  }

  /** Sincronização automática diária (Vercel Cron — ver backend/vercel.json). */
  @Publica()
  @Get("sync")
  async cron(@Headers("authorization") auth?: string) {
    const segredo = process.env.CRON_SECRET;
    const a = Buffer.from(auth ?? "");
    const b = Buffer.from(`Bearer ${segredo}`);
    if (!segredo || a.length !== b.length || !timingSafeEqual(a, b)) throw new HttpException({ erro: "Não autorizado" }, 401);
    const db = this.supabase.admin();
    const { data } = await db.from("configuracoes").select("valor").eq("chave", "kenlo_feed_url").maybeSingle();
    const url = data?.valor || process.env.KENLO_FEED_URL;
    if (!url) throw new HttpException({ erro: "URL do feed do Kenlo não configurada." }, 400);
    try {
      const resumo = await sincronizarKenlo(db, await baixarFeed(url));
      return { ok: true, ...resumo };
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : "Falha";
      await db.from("importacoes").insert({ origem: "kenlo", erros: 1, mensagem });
      throw new HttpException({ erro: mensagem }, 500);
    }
  }
}
