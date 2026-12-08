"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/auth";
import { baixarFeed, sincronizarKenlo } from "@/lib/kenlo";
import { importarCsvKenlo } from "@/lib/kenlo-csv";
import { inteiro, texto } from "@/lib/format";

type Estado = { ok?: string; erro?: string };

export async function salvarFeed(f: FormData) {
  const { supabase } = await exigirAdmin();
  await supabase.from("configuracoes").upsert({ chave: "kenlo_feed_url", valor: texto(f.get("url")), updated_at: new Date().toISOString() });
  revalidatePath("/configuracoes");
}

export async function sincronizarAgora(_: Estado, f: FormData): Promise<Estado> {
  try {
    const { supabase } = await exigirAdmin();
    let xml: string;
    const arquivo = f.get("arquivo");
    if (arquivo instanceof File && arquivo.size > 0) {
      const buf = await arquivo.arrayBuffer();
      const inicio = new TextDecoder("latin1").decode(buf.slice(0, 200)).trimStart();
      if (/\.(csv|txt)$/i.test(arquivo.name) || !inicio.startsWith("<")) {
        const r = await importarCsvKenlo(supabase, buf);
        revalidatePath("/imoveis");
        revalidatePath("/configuracoes");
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
      const { data } = await supabase.from("configuracoes").select("valor").eq("chave", "kenlo_feed_url").maybeSingle();
      const url = data?.valor || process.env.KENLO_FEED_URL;
      if (!url) return { erro: "Informe a URL do feed do Kenlo ou envie o arquivo XML." };
      xml = await baixarFeed(url);
    }
    const r = await sincronizarKenlo(supabase, xml, { inativarAusentes: f.get("inativar") === "on" });
    revalidatePath("/imoveis");
    revalidatePath("/configuracoes");
    return {
      ok: `Formato ${r.formato}: ${r.total} imóveis lidos · ${r.criados} novos · ${r.atualizados} atualizados${r.erros ? ` · ${r.erros} com erro` : ""}.${r.mensagem ? ` ${r.mensagem}` : ""}`,
    };
  } catch (e) {
    return { erro: e instanceof Error ? e.message : "Falha na sincronização." };
  }
}

export async function salvarEtapa(f: FormData) {
  const { supabase } = await exigirAdmin();
  const id = texto(f.get("id"));
  const dados = {
    nome: texto(f.get("nome")) ?? "Etapa",
    ordem: inteiro(f.get("ordem")) ?? 99,
    cor: texto(f.get("cor")) ?? "#2A5546",
    probabilidade: Math.min(100, Math.max(0, inteiro(f.get("probabilidade")) ?? 0)),
  };
  if (id) await supabase.from("etapas_funil").update(dados).eq("id", id);
  else await supabase.from("etapas_funil").insert(dados);
  revalidatePath("/configuracoes");
  revalidatePath("/funil");
}

export async function excluirEtapa(f: FormData) {
  const { supabase } = await exigirAdmin();
  const id = String(f.get("id"));
  const { count } = await supabase.from("negocios").select("id", { count: "exact", head: true }).eq("etapa_id", id).eq("status", "aberto");
  if (count) throw new Error("Esta etapa tem negócios em andamento. Mova-os antes de excluir.");
  await supabase.from("etapas_funil").delete().eq("id", id);
  revalidatePath("/configuracoes");
  revalidatePath("/funil");
}
