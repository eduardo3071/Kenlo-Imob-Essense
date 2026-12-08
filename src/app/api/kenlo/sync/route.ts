import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { baixarFeed, sincronizarKenlo } from "@/lib/kenlo";

export const maxDuration = 300;

/** Sincronização automática diária (Vercel Cron — ver vercel.json). */
export async function GET(req: NextRequest) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });
  }
  const supabase = createAdminClient();
  const { data } = await supabase.from("configuracoes").select("valor").eq("chave", "kenlo_feed_url").maybeSingle();
  const url = data?.valor || process.env.KENLO_FEED_URL;
  if (!url) return NextResponse.json({ erro: "URL do feed do Kenlo não configurada." }, { status: 400 });
  try {
    const resumo = await sincronizarKenlo(supabase, await baixarFeed(url));
    return NextResponse.json({ ok: true, ...resumo });
  } catch (e) {
    const mensagem = e instanceof Error ? e.message : "Falha";
    await supabase.from("importacoes").insert({ origem: "kenlo", erros: 1, mensagem });
    return NextResponse.json({ erro: mensagem }, { status: 500 });
  }
}
