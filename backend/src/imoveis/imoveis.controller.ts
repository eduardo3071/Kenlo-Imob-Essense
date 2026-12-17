import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from "@nestjs/swagger";
import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Query, UploadedFiles, UseInterceptors } from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import { existe, falhou } from "../comum/erro";
import { type Sessao, SessaoAtual } from "../comum/sessao";
import type { Imovel } from "../comum/tipos";
import { type Corpo, inteiro, limparBusca, lista, marcado, parseNumero, texto } from "../comum/util";

function dadosImovel(f: Corpo) {
  return {
    codigo: texto(f.codigo),
    titulo: texto(f.titulo) ?? "Imóvel",
    tipo: texto(f.tipo),
    finalidade: (texto(f.finalidade) ?? "venda") as "venda",
    status: (texto(f.status) ?? "disponivel") as "disponivel",
    valor_venda: parseNumero(f.valor_venda),
    valor_locacao: parseNumero(f.valor_locacao),
    condominio: parseNumero(f.condominio),
    iptu: parseNumero(f.iptu),
    area_util: parseNumero(f.area_util),
    area_total: parseNumero(f.area_total),
    quartos: inteiro(f.quartos),
    suites: inteiro(f.suites),
    banheiros: inteiro(f.banheiros),
    vagas: inteiro(f.vagas),
    cep: texto(f.cep),
    endereco: texto(f.endereco),
    numero: texto(f.numero),
    complemento: texto(f.complemento),
    bairro: texto(f.bairro),
    cidade: texto(f.cidade),
    uf: texto(f.uf)?.toUpperCase() ?? null,
    descricao: texto(f.descricao),
    caracteristicas: lista(f.caracteristicas),
    // Uma URL por linha (as fotos enviadas pelo formulário já chegam aqui como URL).
    fotos: (Array.isArray(f.fotos) ? f.fotos.map(String) : String(f.fotos ?? "").split(/\r?\n/)).map((s) => s.trim()).filter(Boolean),
    destaque: marcado(f.destaque),
    corretor_id: texto(f.corretor_id),
    proprietario_id: texto(f.proprietario_id),
  };
}

const CODIGO_REPETIDO = { "23505": "Já existe um imóvel com este código." };

@ApiTags("Imóveis")
@ApiBearerAuth()
@Controller("imoveis")
export class ImoveisController {
  @Get()
  async listar(@SessaoAtual() { db }: Sessao, @Query() p: Record<string, string>) {
    let q = db.from("imoveis").select("*", { count: "exact" }).limit(300);
    const ordem = p.ordem || "recentes";
    if (ordem === "menor") q = q.order("valor_venda", { ascending: true, nullsFirst: false });
    else if (ordem === "maior") q = q.order("valor_venda", { ascending: false, nullsFirst: false });
    else q = q.order("destaque", { ascending: false }).order("updated_at", { ascending: false });

    const busca = limparBusca(p.q);
    if (busca) q = q.or(`titulo.ilike.%${busca}%,codigo.ilike.%${busca}%,bairro.ilike.%${busca}%,cidade.ilike.%${busca}%,endereco.ilike.%${busca}%`);
    if (p.status) q = q.eq("status", p.status);
    else q = q.neq("status", "inativo");
    if (p.finalidade === "venda") q = q.in("finalidade", ["venda", "venda_locacao"]);
    if (p.finalidade === "locacao") q = q.in("finalidade", ["locacao", "venda_locacao"]);
    if (p.tipo) q = q.eq("tipo", p.tipo);
    if (p.quartos) q = q.gte("quartos", Number(p.quartos));
    const campoValor = p.finalidade === "locacao" ? "valor_locacao" : "valor_venda";
    const vmin = parseNumero(p.min);
    const vmax = parseNumero(p.max);
    if (vmin) q = q.gte(campoValor, vmin);
    if (vmax) q = q.lte(campoValor, vmax);
    if (p.origem) q = q.eq("origem", p.origem);

    const [{ data, count }, ultima] = await Promise.all([
      q,
      db.from("importacoes").select("created_at,total").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    return { imoveis: (data ?? []) as Imovel[], total: count ?? 0, ultimaImportacao: ultima.data };
  }

  /** Ficha do imóvel: negócios, agenda, interessados e proprietário. */
  @Get(":id")
  async ficha(@SessaoAtual() { db }: Sessao, @Param("id") id: string) {
    const { data } = await db.from("imoveis").select("*").eq("id", id).maybeSingle<Imovel>();
    const i = existe(data, "Imóvel");
    const [negocios, atividades, interessados, proprietario] = await Promise.all([
      db.from("negocios").select("*").eq("imovel_id", id).order("created_at", { ascending: false }),
      db.from("atividades").select("*").eq("imovel_id", id).order("data_hora", { ascending: false }),
      db.from("contatos").select("id,nome,telefone,temperatura").eq("imovel_interesse_id", id),
      i.proprietario_id ? db.from("contatos").select("*").eq("id", i.proprietario_id).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    return {
      imovel: i,
      negocios: negocios.data ?? [],
      atividades: atividades.data ?? [],
      interessados: interessados.data ?? [],
      proprietario: proprietario.data,
    };
  }

  /** Envia fotos para o Supabase Storage (bucket "imoveis") e devolve as URLs públicas. */
  @Post("fotos")
  @ApiConsumes("multipart/form-data")
  @ApiBody({ schema: { type: "object", properties: { arquivos: { type: "array", items: { type: "string", format: "binary" } } } } })
  @UseInterceptors(FilesInterceptor("arquivos", 20, { limits: { fileSize: 4 * 1024 * 1024 } }))
  async fotos(@SessaoAtual() { db, user }: Sessao, @UploadedFiles() arquivos: Express.Multer.File[] = []) {
    const urls: string[] = [];
    for (const arq of arquivos) {
      if (!arq.size) continue;
      if (!/^image\//.test(arq.mimetype)) throw new BadRequestException(`${arq.originalname} não é uma imagem.`);
      const ext = (arq.originalname.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const caminho = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await db.storage.from("imoveis").upload(caminho, arq.buffer, { contentType: arq.mimetype || "image/jpeg" });
      if (error) throw new BadRequestException(`Falha no upload da foto: ${error.message}`);
      urls.push(db.storage.from("imoveis").getPublicUrl(caminho).data.publicUrl);
    }
    return { urls };
  }

  @Post()
  async criar(@SessaoAtual() { db }: Sessao, @Body() f: Corpo) {
    const { data, error } = await db.from("imoveis").insert(dadosImovel(f)).select("id").single();
    falhou(error, CODIGO_REPETIDO);
    return { id: data!.id as string };
  }

  @Patch(":id")
  async atualizar(@SessaoAtual() { db }: Sessao, @Param("id") id: string, @Body() f: Corpo) {
    const { error } = await db.from("imoveis").update(dadosImovel(f)).eq("id", id);
    falhou(error, CODIGO_REPETIDO);
    return { id };
  }

  @Patch(":id/status")
  async status(@SessaoAtual() { db }: Sessao, @Param("id") id: string, @Body() f: Corpo) {
    const { error } = await db.from("imoveis").update({ status: texto(f.status) }).eq("id", id);
    falhou(error);
    return { id };
  }

  @Delete(":id")
  async excluir(@SessaoAtual() { db }: Sessao, @Param("id") id: string) {
    const { error } = await db.from("imoveis").delete().eq("id", id);
    falhou(error);
    return { id };
  }
}
