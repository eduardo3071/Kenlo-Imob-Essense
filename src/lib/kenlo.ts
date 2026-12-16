import "server-only";
import { XMLParser } from "fast-xml-parser";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Importação de imóveis do Kenlo Imob via feed XML.
 *
 * O Kenlo exporta a carteira para portais em formatos XML padrão de mercado.
 * Este leitor aceita os dois mais usados:
 *  - VRSync (Viva Real / ZAP / OLX): <ListingDataFeed><Listings><Listing>…
 *  - "Carga" ZAP/inGaia legado:       <Carga><Imoveis><Imovel>…
 * Além disso tenta um modo genérico para qualquer XML com nós de imóvel.
 */

type Novo = {
  codigo: string;
  origem: "kenlo";
  titulo: string;
  tipo: string | null;
  finalidade: "venda" | "locacao" | "venda_locacao";
  valor_venda: number | null;
  valor_locacao: number | null;
  condominio: number | null;
  iptu: number | null;
  area_util: number | null;
  area_total: number | null;
  quartos: number | null;
  suites: number | null;
  banheiros: number | null;
  vagas: number | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  cep: string | null;
  latitude: number | null;
  longitude: number | null;
  descricao: string | null;
  caracteristicas: string[];
  fotos: string[];
  destaque: boolean;
};

const arr = <T,>(v: T | T[] | undefined | null): T[] => (v == null ? [] : Array.isArray(v) ? v : [v]);
const txt = (v: unknown): string | null => {
  if (v == null) return null;
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if ("#text" in o) return txt(o["#text"]);
    return null;
  }
  const s = String(v).trim();
  return s === "" ? null : s;
};
const num = (v: unknown): number | null => {
  const s = txt(v);
  if (!s) return null;
  let t = s.replace(/[^\d,.-]/g, "");
  if (t.includes(",") && t.lastIndexOf(",") > t.lastIndexOf(".")) t = t.replace(/\./g, "").replace(",", ".");
  else t = t.replace(/,/g, "");
  const n = Number(t);
  return Number.isFinite(n) && n !== 0 ? n : null;
};
const int = (v: unknown) => {
  const n = num(v);
  return n == null ? null : Math.round(n);
};
/** Busca um campo ignorando maiúsculas/minúsculas e aceitando vários nomes. */
function campo(o: Record<string, unknown> | undefined, ...nomes: string[]): unknown {
  if (!o) return undefined;
  const mapa = new Map(Object.keys(o).map((k) => [k.toLowerCase(), k]));
  for (const n of nomes) {
    const k = mapa.get(n.toLowerCase());
    if (k !== undefined && o[k] != null && o[k] !== "") return o[k];
  }
  return undefined;
}

const TIPOS_VRSYNC: Record<string, string> = {
  "residential / apartment": "Apartamento",
  "residential / home": "Casa",
  "residential / condo": "Casa em condomínio",
  "residential / penthouse": "Cobertura",
  "residential / flat": "Flat",
  "residential / kitnet": "Kitnet",
  "residential / sobrado": "Sobrado",
  "residential / land lot": "Terreno",
  "residential / farm ranch": "Chácara",
  "residential / village house": "Casa em condomínio",
  "commercial / office": "Sala comercial",
  "commercial / business": "Ponto comercial",
  "commercial / building": "Prédio",
  "commercial / industrial": "Galpão",
  "commercial / land lot": "Terreno",
  "commercial / agricultural": "Fazenda",
  "commercial / retail": "Loja",
};

function finalidadeDe(venda: number | null, locacao: number | null, transacao?: string | null): Novo["finalidade"] {
  const t = (transacao ?? "").toLowerCase();
  if (t.includes("sale/rent") || t.includes("venda/loca") || (venda && locacao)) return "venda_locacao";
  if (t.includes("rent") || t.includes("loca")) return "locacao";
  if (!venda && locacao) return "locacao";
  return "venda";
}

function deVRSync(l: Record<string, unknown>): Novo | null {
  const d = (campo(l, "Details") ?? {}) as Record<string, unknown>;
  const loc = (campo(l, "Location") ?? {}) as Record<string, unknown>;
  const codigo = txt(campo(l, "ListingID", "ListingId"));
  if (!codigo) return null;
  const venda = num(campo(d, "ListPrice"));
  const locacao = num(campo(d, "RentalPrice"));
  const tipoRaw = (txt(campo(d, "PropertyType")) ?? "").toLowerCase();
  const fotos = arr(campo((campo(l, "Media") ?? {}) as Record<string, unknown>, "Item") as unknown[])
    .filter((m) => {
      const med = (m as Record<string, unknown>)?.["@_medium"];
      return !med || String(med).toLowerCase() === "image";
    })
    .map((m) => txt(m))
    .filter((s): s is string => !!s);
  const feats = arr(campo((campo(d, "Features") ?? {}) as Record<string, unknown>, "Feature") as unknown[])
    .map((f) => txt(f))
    .filter((s): s is string => !!s);
  const state = campo(loc, "State");
  return {
    codigo,
    origem: "kenlo",
    titulo: txt(campo(l, "Title")) ?? `Imóvel ${codigo}`,
    tipo: TIPOS_VRSYNC[tipoRaw] ?? (tipoRaw ? tipoRaw.split("/").pop()!.trim() : null),
    finalidade: finalidadeDe(venda, locacao, txt(campo(l, "TransactionType"))),
    valor_venda: venda,
    valor_locacao: locacao,
    condominio: num(campo(d, "PropertyAdministrationFee")),
    iptu: num(campo(d, "YearlyTax", "Iptu")),
    area_util: num(campo(d, "LivingArea")),
    area_total: num(campo(d, "LotArea")),
    quartos: int(campo(d, "Bedrooms")),
    suites: int(campo(d, "Suites")),
    banheiros: int(campo(d, "Bathrooms")),
    vagas: int(campo(d, "Garage")),
    endereco: txt(campo(loc, "Address")),
    numero: txt(campo(loc, "StreetNumber")),
    complemento: txt(campo(loc, "Complement")),
    bairro: txt(campo(loc, "Neighborhood")),
    cidade: txt(campo(loc, "City")),
    uf: (state && typeof state === "object" ? txt((state as Record<string, unknown>)["@_abbreviation"]) : null) ?? txt(state)?.slice(0, 2) ?? null,
    cep: txt(campo(loc, "PostalCode")),
    latitude: num(campo(loc, "Latitude")),
    longitude: num(campo(loc, "Longitude")),
    descricao: txt(campo(d, "Description")),
    caracteristicas: feats,
    fotos,
    destaque: String(txt(campo(l, "Featured")) ?? "").toLowerCase() === "true",
  };
}

function deCarga(i: Record<string, unknown>): Novo | null {
  const codigo = txt(campo(i, "CodigoImovel", "Codigo", "Referencia", "CodigoCliente", "id"));
  if (!codigo) return null;
  const venda = num(campo(i, "PrecoVenda", "ValorVenda", "Preco"));
  const locacao = num(campo(i, "PrecoLocacao", "ValorLocacao", "ValorAluguel"));
  const fotosNode = campo(i, "Fotos", "Imagens");
  const fotos = arr(campo((fotosNode ?? {}) as Record<string, unknown>, "Foto", "Imagem") as unknown[])
    .map((f) => (typeof f === "object" ? txt(campo(f as Record<string, unknown>, "URLArquivo", "Url", "URL", "Link")) : txt(f)))
    .filter((s): s is string => !!s);
  // Características booleanas (ex.: <Piscina>1</Piscina>)
  const BOOL = ["Piscina", "Churrasqueira", "Academia", "Playground", "SalaoFestas", "Sauna", "Quadra", "Elevador", "Varanda", "VarandaGourmet", "ArCondicionado", "Mobiliado", "Portaria24h", "Lareira", "Jardim", "Quintal", "Closet", "Escritorio", "AreaServico", "Despensa", "Hidromassagem"];
  const caracteristicas = BOOL.filter((b) => ["1", "true", "sim", "s"].includes(String(txt(campo(i, b)) ?? "").toLowerCase())).map((b) =>
    b.replace(/([a-z])([A-Z])/g, "$1 $2").replace("Salao", "Salão").replace("24h", " 24h"),
  );
  return {
    codigo,
    origem: "kenlo",
    titulo: txt(campo(i, "TituloImovel", "Titulo", "TituloAnuncio")) ?? `${txt(campo(i, "TipoImovel")) ?? "Imóvel"} ${codigo}`,
    tipo: txt(campo(i, "SubTipoImovel", "TipoImovel", "Tipo")),
    finalidade: finalidadeDe(venda, locacao, txt(campo(i, "Finalidade", "TipoOferta"))),
    valor_venda: venda,
    valor_locacao: locacao,
    condominio: num(campo(i, "PrecoCondominio", "ValorCondominio", "Condominio")),
    iptu: num(campo(i, "ValorIPTU", "IPTU", "PrecoIptu")),
    area_util: num(campo(i, "AreaUtil", "AreaPrivativa", "AreaConstruida")),
    area_total: num(campo(i, "AreaTotal", "AreaTerreno")),
    quartos: int(campo(i, "QtdDormitorios", "Dormitorios", "Quartos")),
    suites: int(campo(i, "QtdSuites", "Suites")),
    banheiros: int(campo(i, "QtdBanheiros", "Banheiros")),
    vagas: int(campo(i, "QtdVagas", "Vagas", "VagasGaragem")),
    endereco: txt(campo(i, "Endereco", "Logradouro")),
    numero: txt(campo(i, "Numero")),
    complemento: txt(campo(i, "Complemento")),
    bairro: txt(campo(i, "Bairro")),
    cidade: txt(campo(i, "Cidade")),
    uf: txt(campo(i, "UF", "Estado"))?.slice(0, 2) ?? null,
    cep: txt(campo(i, "CEP")),
    latitude: num(campo(i, "Latitude")),
    longitude: num(campo(i, "Longitude")),
    descricao: txt(campo(i, "Observacao", "Descricao", "DescricaoImovel")),
    caracteristicas,
    fotos,
    destaque: ["1", "true", "sim"].includes(String(txt(campo(i, "Destaque", "SuperDestaque")) ?? "").toLowerCase()),
  };
}

export function lerFeed(xml: string): { formato: string; imoveis: Novo[] } {
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", parseTagValue: false, trimValues: true });
  const doc = parser.parse(xml) as Record<string, unknown>;

  const feed = campo(doc, "ListingDataFeed") as Record<string, unknown> | undefined;
  if (feed) {
    const listings = arr(campo((campo(feed, "Listings") ?? {}) as Record<string, unknown>, "Listing") as Record<string, unknown>[]);
    return { formato: "VRSync", imoveis: listings.map(deVRSync).filter((x): x is Novo => !!x) };
  }
  const carga = (campo(doc, "Carga", "Imoveis", "Document") ?? doc) as Record<string, unknown>;
  let lista = campo(carga, "Imovel");
  if (!lista) lista = campo((campo(carga, "Imoveis") ?? {}) as Record<string, unknown>, "Imovel");
  if (lista) return { formato: "Carga XML (ZAP/inGaia)", imoveis: arr(lista as Record<string, unknown>[]).map(deCarga).filter((x): x is Novo => !!x) };

  throw new Error("Formato de XML não reconhecido. Use o feed VRSync (Viva Real/ZAP) ou o XML de carga do Kenlo.");
}

/** Importa/atualiza os imóveis do feed XML (chave: código). Imóveis removidos do feed viram "inativo". */
export async function sincronizarKenlo(supabase: SupabaseClient, xml: string, opcoes: { inativarAusentes?: boolean } = {}) {
  const { formato, imoveis } = lerFeed(xml);
  return importarImoveis(supabase, formato, imoveis, opcoes);
}

/** "SO0541-HAC0" -> "SO0541". Outros formatos ficam como estão. */
export function normalizarCodigo(codigo: string) {
  return codigo.trim().replace(/^([A-Z]{2,3}\d{3,6})-[A-Z0-9]{2,6}$/i, "$1").toUpperCase();
}

/** Registro de imóvel vindo do Kenlo (XML completo ou planilha parcial). */
export type RegistroKenlo = Partial<Novo> & { codigo: string; titulo: string };

/**
 * Grava os imóveis no banco (chave: código).
 * Campos ausentes no registro não são alterados nos imóveis existentes.
 * `preservarNosExistentes` lista campos que só são preenchidos em imóveis novos.
 */
export async function importarImoveis(
  supabase: SupabaseClient,
  formato: string,
  imoveis: RegistroKenlo[],
  opcoes: { inativarAusentes?: boolean; preservarNosExistentes?: (keyof Novo)[] } = {},
) {
  // O site/feed do Kenlo pode trazer o código com sufixo ("SO0541-HAC0"); no cadastro (e no backup) ele é "SO0541".
  imoveis = imoveis.map((i) => ({ ...i, codigo: normalizarCodigo(i.codigo) }));
  const codigos = imoveis.map((i) => i.codigo);
  const existentes = new Set<string>();
  for (let n = 0; n < codigos.length; n += 500) {
    const { data } = await supabase.from("imoveis").select("codigo").in("codigo", codigos.slice(n, n + 500));
    (data ?? []).forEach((r) => existentes.add(r.codigo as string));
  }

  let erros = 0;
  const mensagens: string[] = [];
  // Novos entram como "disponível"; nos existentes o status definido no CRM
  // (reservado, vendido…) é preservado.
  const novos = imoveis.filter((i) => !existentes.has(i.codigo)).map((i) => ({ ...i, status: "disponivel" as const }));
  const preservar = opcoes.preservarNosExistentes ?? [];
  const atuais = imoveis
    .filter((i) => existentes.has(i.codigo))
    .map((i) => Object.fromEntries(Object.entries(i).filter(([k]) => !preservar.includes(k as keyof Novo))) as RegistroKenlo);
  for (const grupo of [novos, atuais]) {
    for (let n = 0; n < grupo.length; n += 200) {
      const lote = grupo.slice(n, n + 200);
      const { error } = await supabase.from("imoveis").upsert(lote, { onConflict: "codigo" });
      if (error) {
        erros += lote.length;
        mensagens.push(error.message);
      }
    }
  }
  // Imóveis que tinham saído do feed e voltaram são reativados.
  for (let n = 0; n < codigos.length; n += 500) {
    await supabase.from("imoveis").update({ status: "disponivel" }).eq("origem", "kenlo").eq("status", "inativo").in("codigo", codigos.slice(n, n + 500));
  }

  let inativados = 0;
  if (opcoes.inativarAusentes !== false && codigos.length > 0) {
    const { data: ativos } = await supabase.from("imoveis").select("id,codigo").eq("origem", "kenlo").eq("status", "disponivel");
    const noFeed = new Set(codigos);
    const remover = (ativos ?? []).filter((a) => !noFeed.has(a.codigo as string)).map((a) => a.id as string);
    if (remover.length) {
      await supabase.from("imoveis").update({ status: "inativo" }).in("id", remover);
      inativados = remover.length;
    }
  }

  const resumo = {
    origem: "kenlo",
    formato,
    total: imoveis.length,
    criados: imoveis.filter((i) => !existentes.has(i.codigo)).length,
    atualizados: imoveis.filter((i) => existentes.has(i.codigo)).length,
    erros,
    mensagem: [inativados ? `${inativados} imóvel(is) fora do feed marcados como inativos.` : null, ...mensagens].filter(Boolean).join(" ") || null,
  };
  await supabase.from("importacoes").insert(resumo);
  return resumo;
}

export async function baixarFeed(url: string) {
  const r = await fetch(url, { cache: "no-store", headers: { "User-Agent": "CRM-Essense/1.0" } });
  if (!r.ok) throw new Error(`Não foi possível baixar o feed (HTTP ${r.status}).`);
  return r.text();
}
