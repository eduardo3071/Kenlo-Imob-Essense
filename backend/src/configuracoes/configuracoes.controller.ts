import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { BadRequestException, Body, Controller, Delete, Get, Param, Post } from "@nestjs/common";
import { falhou } from "../comum/erro";
import { type Sessao, SessaoAtual, SoAdmin } from "../comum/sessao";
import { type Corpo, inteiro, texto } from "../comum/util";

@SoAdmin()
@ApiTags("Configurações (admin)")
@ApiBearerAuth()
@Controller("configuracoes")
export class ConfiguracoesController {
  @Get()
  async ler(@SessaoAtual() { db }: Sessao) {
    const etapas = await db.from("etapas_funil").select("*").order("ordem");
    return { etapas: etapas.data ?? [] };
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
