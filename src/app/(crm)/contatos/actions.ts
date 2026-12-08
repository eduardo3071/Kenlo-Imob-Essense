"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessao } from "@/lib/auth";
import { inteiro, parseNumero, texto } from "@/lib/format";
import type { Contato } from "@/lib/types";

function dadosContato(f: FormData) {
  return {
    nome: texto(f.get("nome")) ?? "Sem nome",
    email: texto(f.get("email")),
    telefone: texto(f.get("telefone")),
    whatsapp: texto(f.get("whatsapp")) ?? texto(f.get("telefone")),
    cpf_cnpj: texto(f.get("cpf_cnpj")),
    data_nascimento: texto(f.get("data_nascimento")),
    profissao: texto(f.get("profissao")),
    tipo: (texto(f.get("tipo")) ?? "lead") as Contato["tipo"],
    origem: texto(f.get("origem")),
    temperatura: (texto(f.get("temperatura")) ?? "morno") as Contato["temperatura"],
    interesse: (texto(f.get("interesse")) ?? "compra") as Contato["interesse"],
    tipo_imovel_interesse: texto(f.get("tipo_imovel_interesse")),
    orcamento_min: parseNumero(f.get("orcamento_min")),
    orcamento_max: parseNumero(f.get("orcamento_max")),
    quartos_min: inteiro(f.get("quartos_min")),
    bairros_interesse: texto(f.get("bairros_interesse")),
    cidade: texto(f.get("cidade")),
    observacoes: texto(f.get("observacoes")),
    corretor_id: texto(f.get("corretor_id")),
    imovel_interesse_id: texto(f.get("imovel_interesse_id")),
  };
}

export async function salvarContato(f: FormData) {
  const { supabase, user } = await getSessao();
  const id = texto(f.get("id"));
  const dados = dadosContato(f);
  if (id) {
    const { error } = await supabase.from("contatos").update(dados).eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath(`/contatos/${id}`);
  } else {
    if (!dados.corretor_id) dados.corretor_id = user.id;
    const { data, error } = await supabase.from("contatos").insert(dados).select("id").single();
    if (error) throw new Error(error.message);
    await supabase.from("interacoes").insert({ contato_id: data.id, autor_id: user.id, tipo: "sistema", texto: "Contato cadastrado no CRM." });

    // Cria automaticamente o negócio na primeira etapa do funil para leads.
    if (f.get("criar_negocio") === "on") {
      const { data: etapa } = await supabase.from("etapas_funil").select("id").order("ordem").limit(1).maybeSingle();
      await supabase.from("negocios").insert({
        titulo: `${dados.nome} — ${dados.interesse === "locacao" ? "Locação" : "Compra"}`,
        contato_id: data.id,
        imovel_id: dados.imovel_interesse_id,
        corretor_id: dados.corretor_id,
        etapa_id: etapa?.id ?? null,
        tipo: dados.interesse === "locacao" ? "locacao" : "venda",
        valor: dados.orcamento_max,
      });
      revalidatePath("/funil");
    }
    revalidatePath("/contatos");
    redirect(`/contatos/${data.id}`);
  }
  revalidatePath("/contatos");
}

export async function excluirContato(f: FormData) {
  const { supabase } = await getSessao();
  const id = String(f.get("id"));
  const { error } = await supabase.from("contatos").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/contatos");
  redirect("/contatos");
}

export async function adicionarInteracao(f: FormData) {
  const { supabase, user } = await getSessao();
  const textoNota = texto(f.get("texto"));
  if (!textoNota) return;
  const contato_id = texto(f.get("contato_id"));
  const negocio_id = texto(f.get("negocio_id"));
  await supabase.from("interacoes").insert({
    contato_id,
    negocio_id,
    autor_id: user.id,
    tipo: texto(f.get("tipo")) ?? "nota",
    texto: textoNota,
  });
  if (contato_id) revalidatePath(`/contatos/${contato_id}`);
  if (negocio_id) revalidatePath(`/funil/${negocio_id}`);
}

export async function alterarTemperatura(f: FormData) {
  const { supabase } = await getSessao();
  const id = String(f.get("id"));
  await supabase.from("contatos").update({ temperatura: f.get("temperatura") }).eq("id", id);
  revalidatePath(`/contatos/${id}`);
  revalidatePath("/contatos");
}
