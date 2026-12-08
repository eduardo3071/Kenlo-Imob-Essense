"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessao } from "@/lib/auth";
import { inteiro, parseNumero, texto } from "@/lib/format";

const lista = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split(/[\n,;]/)
    .map((s) => s.trim())
    .filter(Boolean);

export async function salvarImovel(f: FormData) {
  const { supabase, user } = await getSessao();
  const id = texto(f.get("id"));

  // Upload de fotos para o Supabase Storage (bucket "imoveis")
  const novasFotos: string[] = [];
  for (const arq of f.getAll("arquivos")) {
    if (!(arq instanceof File) || arq.size === 0) continue;
    const ext = (arq.name.split(".").pop() || "jpg").toLowerCase();
    const caminho = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage.from("imoveis").upload(caminho, arq, { contentType: arq.type || "image/jpeg" });
    if (error) throw new Error(`Falha no upload da foto: ${error.message}`);
    novasFotos.push(supabase.storage.from("imoveis").getPublicUrl(caminho).data.publicUrl);
  }

  const dados = {
    codigo: texto(f.get("codigo")),
    titulo: texto(f.get("titulo")) ?? "Imóvel",
    tipo: texto(f.get("tipo")),
    finalidade: (texto(f.get("finalidade")) ?? "venda") as "venda",
    status: (texto(f.get("status")) ?? "disponivel") as "disponivel",
    valor_venda: parseNumero(f.get("valor_venda")),
    valor_locacao: parseNumero(f.get("valor_locacao")),
    condominio: parseNumero(f.get("condominio")),
    iptu: parseNumero(f.get("iptu")),
    area_util: parseNumero(f.get("area_util")),
    area_total: parseNumero(f.get("area_total")),
    quartos: inteiro(f.get("quartos")),
    suites: inteiro(f.get("suites")),
    banheiros: inteiro(f.get("banheiros")),
    vagas: inteiro(f.get("vagas")),
    cep: texto(f.get("cep")),
    endereco: texto(f.get("endereco")),
    numero: texto(f.get("numero")),
    complemento: texto(f.get("complemento")),
    bairro: texto(f.get("bairro")),
    cidade: texto(f.get("cidade")),
    uf: texto(f.get("uf"))?.toUpperCase() ?? null,
    descricao: texto(f.get("descricao")),
    caracteristicas: lista(f.get("caracteristicas")),
    fotos: [
      ...String(f.get("fotos") ?? "")
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean),
      ...novasFotos,
    ],
    destaque: f.get("destaque") === "on",
    corretor_id: texto(f.get("corretor_id")),
    proprietario_id: texto(f.get("proprietario_id")),
  };

  if (id) {
    const { error } = await supabase.from("imoveis").update(dados).eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath(`/imoveis/${id}`);
    revalidatePath("/imoveis");
    return;
  }
  const { data, error } = await supabase.from("imoveis").insert(dados).select("id").single();
  if (error) throw new Error(error.code === "23505" ? "Já existe um imóvel com este código." : error.message);
  revalidatePath("/imoveis");
  redirect(`/imoveis/${data.id}`);
}

export async function alterarStatusImovel(f: FormData) {
  const { supabase } = await getSessao();
  const id = String(f.get("id"));
  await supabase.from("imoveis").update({ status: f.get("status") }).eq("id", id);
  revalidatePath(`/imoveis/${id}`);
  revalidatePath("/imoveis");
}

export async function excluirImovel(f: FormData) {
  const { supabase } = await getSessao();
  await supabase.from("imoveis").delete().eq("id", String(f.get("id")));
  revalidatePath("/imoveis");
  redirect("/imoveis");
}
