import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { importarImoveis, type RegistroKenlo } from "./kenlo";

/**
 * Leitor da planilha exportada pelo Kenlo Imob em
 * Imóveis → Portais → (portal) → Visualizar carga → Excel.
 *
 * O arquivo vem como CSV separado por ";" e com acentos em Latin-1:
 * Referência;Tipo de anúncio;Status publicação;Dt. publicação;Tipo;Finalidade;Bairro;
 * Empreendimento;Cidade;$Venda;$Locação;Dorm;Fotos;Vagas;Área total;
 * Área útil/construída;Captador(es);Exclusivo?
 *
 * A planilha não traz fotos, descrição nem endereço completo: esses dados
 * continuam vindo do feed XML ou do cadastro manual.
 */

/** Decodifica o arquivo: UTF-8 quando válido, senão Windows-1252 (Latin-1). */
export function decodificar(buf: ArrayBuffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf).replace(/^﻿/, "");
  } catch {
    return new TextDecoder("windows-1252").decode(buf);
  }
}

/** Parser de CSV com aspas, separador ";" ou "," detectado pela primeira linha. */
export function lerCsv(texto: string): string[][] {
  const primeira = texto.split(/\r?\n/, 1)[0] ?? "";
  const sep = (primeira.match(/;/g) ?? []).length >= (primeira.match(/,/g) ?? []).length ? ";" : ",";
  const linhas: string[][] = [];
  let linha: string[] = [];
  let campo = "";
  let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"') {
        if (texto[i + 1] === '"') {
          campo += '"';
          i++;
        } else aspas = false;
      } else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) {
      linha.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      linha.push(campo);
      if (linha.some((v) => v.trim() !== "")) linhas.push(linha);
      linha = [];
      campo = "";
    } else campo += c;
  }
  linha.push(campo);
  if (linha.some((v) => v.trim() !== "")) linhas.push(linha);
  return linhas;
}

/** Normaliza texto: minúsculas, sem acentos e sem espaços extras. */
export const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9$?/ ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const numero = (v: string | undefined) => {
  if (!v) return null;
  let s = v.trim().replace(/[R$\s]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
};
const inteiro = (v: string | undefined) => {
  if (v == null || v.trim() === "") return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? Math.round(n) : null;
};

export type LinhaCsvKenlo = RegistroKenlo & { captador?: string | null };

/** Converte o CSV do Kenlo em registros de imóveis. */
export function lerCsvKenlo(texto: string): LinhaCsvKenlo[] {
  const [cab, ...dados] = lerCsv(texto);
  if (!cab) throw new Error("Planilha vazia.");
  const idx = new Map(cab.map((c, i) => [normalizar(c), i]));
  const col = (linha: string[], ...nomes: string[]) => {
    for (const n of nomes) {
      const i = idx.get(normalizar(n));
      if (i !== undefined) return linha[i]?.trim() || undefined;
    }
    return undefined;
  };
  if (!idx.has("referencia")) {
    throw new Error('Planilha não reconhecida: falta a coluna "Referência". Use o Excel de Imóveis → Portais → Visualizar carga do Kenlo.');
  }

  const vistos = new Set<string>();
  const out: LinhaCsvKenlo[] = [];
  for (const l of dados) {
    const codigo = col(l, "Referência");
    if (!codigo || vistos.has(codigo)) continue;
    vistos.add(codigo);

    const venda = numero(col(l, "$Venda", "Venda", "Valor de venda"));
    const locacao = numero(col(l, "$Locação", "Locação", "Valor de locação"));
    const tipo = col(l, "Tipo", "Tipo do imóvel") ?? null;
    const uso = col(l, "Finalidade"); // Residencial / Comercial
    const bairro = col(l, "Bairro") ?? null;
    const cidade = col(l, "Cidade") ?? null;
    const empreendimento = col(l, "Empreendimento");
    const anuncio = col(l, "Tipo de anúncio") ?? "";
    const exclusivo = normalizar(col(l, "Exclusivo?", "Exclusivo") ?? "") === "sim";
    const finalidade: RegistroKenlo["finalidade"] = venda && locacao ? "venda_locacao" : locacao && !venda ? "locacao" : "venda";
    const para = finalidade === "venda_locacao" ? "para venda e locação" : finalidade === "locacao" ? "para locação" : "para venda";
    const titulo = [`${tipo ?? "Imóvel"}${uso ? ` ${uso.toLowerCase()}` : ""} ${para}`, empreendimento, bairro, cidade].filter(Boolean).join(", ");

    const caracteristicas: string[] = [];
    if (uso) caracteristicas.push(uso);
    if (empreendimento) caracteristicas.push(`Empreendimento: ${empreendimento}`);
    if (exclusivo) caracteristicas.push("Exclusividade Essense");

    out.push({
      codigo,
      origem: "kenlo",
      titulo,
      tipo,
      finalidade,
      valor_venda: venda,
      valor_locacao: locacao,
      // Terrenos, salões e lojas vêm com 0 dormitórios: fica vazio.
      quartos: inteiro(col(l, "Dorm", "Dormitórios")) || null,
      vagas: inteiro(col(l, "Vagas")),
      area_total: numero(col(l, "Área total")),
      area_util: numero(col(l, "Área útil/construída", "Área útil")),
      bairro,
      cidade,
      caracteristicas,
      destaque: /destaque/i.test(anuncio),
      captador: col(l, "Captador(es)", "Captador")?.split(/[,;/]/)[0]?.trim() ?? null,
    });
  }
  return out;
}

/**
 * Importa a planilha do Kenlo. Imóveis novos entram com os dados da planilha;
 * nos existentes, título e características editados no CRM são mantidos.
 * O captador é ligado ao corretor do CRM com o mesmo nome.
 * Nada é inativado: a planilha traz só os imóveis daquele portal.
 */
export async function importarCsvKenlo(supabase: SupabaseClient, buf: ArrayBuffer) {
  const linhas = lerCsvKenlo(decodificar(buf));
  if (linhas.length === 0) throw new Error("Nenhum imóvel encontrado na planilha.");
  const registros: RegistroKenlo[] = linhas.map((l) => {
    const r: LinhaCsvKenlo = { ...l };
    delete r.captador;
    return r;
  });
  const resumo = await importarImoveis(supabase, "Planilha CSV do Kenlo", registros, {
    inativarAusentes: false,
    preservarNosExistentes: ["titulo", "caracteristicas"],
  });

  // Liga o captador ao corretor cadastrado com o mesmo nome.
  const { data: perfis } = await supabase.from("profiles").select("id,nome");
  const porNome = new Map((perfis ?? []).map((p) => [normalizar(p.nome as string), p.id as string]));
  const porCorretor = new Map<string, string[]>();
  const semCadastro = new Set<string>();
  for (const l of linhas) {
    if (!l.captador) continue;
    const id = porNome.get(normalizar(l.captador));
    if (!id) {
      semCadastro.add(l.captador);
      continue;
    }
    porCorretor.set(id, [...(porCorretor.get(id) ?? []), l.codigo]);
  }
  let ligados = 0;
  for (const [id, codigos] of porCorretor) {
    for (let n = 0; n < codigos.length; n += 500) {
      const { error } = await supabase.from("imoveis").update({ corretor_id: id }).in("codigo", codigos.slice(n, n + 500));
      if (!error) ligados += Math.min(500, codigos.length - n);
    }
  }
  return { ...resumo, ligados, semCadastro: [...semCadastro] };
}
