"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin, getSessao } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { parseNumero, texto } from "@/lib/format";

type Estado = { ok?: string; erro?: string };

export async function criarUsuario(_: Estado, f: FormData): Promise<Estado> {
  try {
    await exigirAdmin();
    const admin = createAdminClient();
    const email = String(f.get("email") ?? "").trim().toLowerCase();
    const senha = String(f.get("senha") ?? "");
    if (senha.length < 8) return { erro: "A senha provisória precisa ter ao menos 8 caracteres." };
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: senha,
      email_confirm: true,
      user_metadata: { nome: texto(f.get("nome")) },
    });
    if (error) return { erro: error.message.includes("already") ? "Já existe um usuário com este e-mail." : error.message };
    await admin
      .from("profiles")
      .update({
        nome: texto(f.get("nome")) ?? email,
        telefone: texto(f.get("telefone")),
        creci: texto(f.get("creci")),
        cargo: texto(f.get("cargo")) ?? "corretor",
        ativo: true, // criado pelo administrador: já entra liberado
      })
      .eq("id", data.user.id);
    revalidatePath("/equipe");
    return { ok: `Usuário ${email} criado. Envie a senha provisória para a pessoa; ela pode trocá-la em Meu perfil.` };
  } catch (e) {
    return { erro: e instanceof Error ? e.message : "Não foi possível criar o usuário." };
  }
}

export async function atualizarMembro(f: FormData) {
  const { supabase } = await exigirAdmin();
  const id = String(f.get("id"));
  const { error } = await supabase
    .from("profiles")
    .update({
      cargo: texto(f.get("cargo")) ?? "corretor",
      ativo: f.get("ativo") === "on",
      meta_mensal: parseNumero(f.get("meta_mensal")) ?? 0,
      creci: texto(f.get("creci")),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/equipe");
}

export async function aprovarMembro(f: FormData) {
  const { supabase } = await exigirAdmin();
  const cargo = texto(f.get("cargo")) ?? "corretor";
  const { error } = await supabase
    .from("profiles")
    .update({ ativo: true, cargo: ["admin", "gerente", "corretor"].includes(cargo) ? cargo : "corretor" })
    .eq("id", String(f.get("id")));
  if (error) throw new Error(error.message);
  revalidatePath("/equipe");
}

export async function atualizarPerfil(_: Estado, f: FormData): Promise<Estado> {
  const { supabase, user } = await getSessao();
  const { error } = await supabase
    .from("profiles")
    .update({ nome: texto(f.get("nome")) ?? "", telefone: texto(f.get("telefone")), creci: texto(f.get("creci")), meta_mensal: parseNumero(f.get("meta_mensal")) ?? 0 })
    .eq("id", user.id);
  if (error) return { erro: error.message };
  const senha = String(f.get("senha") ?? "");
  if (senha) {
    if (senha.length < 8) return { erro: "A nova senha precisa ter ao menos 8 caracteres." };
    const { error: e2 } = await supabase.auth.updateUser({ password: senha });
    if (e2) return { erro: e2.message };
  }
  revalidatePath("/", "layout");
  return { ok: senha ? "Perfil e senha atualizados." : "Perfil atualizado." };
}
