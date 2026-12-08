import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/server";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function autorizado(req: NextRequest) {
  const esperado = process.env.LEADS_API_TOKEN;
  if (!esperado) return false;
  const recebido = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "") || req.nextUrl.searchParams.get("token") || "";
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

/** Recebe leads de formulários do site, landing pages e automações. */
export async function POST(req: NextRequest) {
  if (!autorizado(req)) return NextResponse.json({ erro: "Não autorizado" }, { status: 401, headers: CORS });

  let corpo: Record<string, unknown>;
  try {
    const tipo = req.headers.get("content-type") ?? "";
    corpo = tipo.includes("application/json") ? await req.json() : Object.fromEntries((await req.formData()).entries());
  } catch {
    return NextResponse.json({ erro: "Corpo inválido" }, { status: 400, headers: CORS });
  }
  const s = (k: string) => {
    const v = corpo[k];
    return typeof v === "string" && v.trim() ? v.trim().slice(0, 2000) : null;
  };
  const nome = s("nome") ?? s("name");
  const telefone = s("telefone") ?? s("phone") ?? s("whatsapp");
  const email = s("email");
  if (!nome || (!telefone && !email)) return NextResponse.json({ erro: "Informe nome e telefone ou e-mail." }, { status: 422, headers: CORS });

  const supabase = createAdminClient();
  const codigo = s("codigo_imovel") ?? s("imovel");
  const { data: imovel } = codigo
    ? await supabase.from("imoveis").select("id,titulo,corretor_id,finalidade").eq("codigo", codigo).maybeSingle()
    : { data: null };
  const interesse = s("interesse") ?? (imovel?.finalidade === "locacao" ? "locacao" : "compra");

  // Evita duplicar: reaproveita o contato com mesmo e-mail ou telefone.
  const filtros = [email && `email.eq.${email.replace(/[,()]/g, "")}`, telefone && `telefone.eq.${telefone.replace(/[,()]/g, "")}`].filter(Boolean).join(",");
  const { data: existente } = await supabase.from("contatos").select("id,corretor_id").or(filtros).limit(1).maybeSingle();

  let contatoId = existente?.id as string | undefined;
  const corretor = (existente?.corretor_id as string | null) ?? (imovel?.corretor_id as string | null) ?? null;
  if (!contatoId) {
    const { data, error } = await supabase
      .from("contatos")
      .insert({
        nome,
        telefone,
        whatsapp: telefone,
        email,
        origem: s("origem") ?? "Site",
        tipo: "lead",
        temperatura: "quente",
        interesse: ["compra", "locacao", "ambos", "venda_imovel"].includes(interesse) ? interesse : "compra",
        imovel_interesse_id: imovel?.id ?? null,
        corretor_id: corretor,
        observacoes: s("mensagem") ?? s("message"),
      })
      .select("id")
      .single();
    if (error) return NextResponse.json({ erro: error.message }, { status: 500, headers: CORS });
    contatoId = data.id;
  }

  await supabase.from("interacoes").insert({
    contato_id: contatoId,
    tipo: "sistema",
    texto: `Lead recebido via ${s("origem") ?? "site"}${imovel ? ` — interesse no imóvel ${codigo} (${imovel.titulo})` : ""}.${s("mensagem") ? `\nMensagem: ${s("mensagem")}` : ""}`,
  });

  const { data: etapa } = await supabase.from("etapas_funil").select("id").order("ordem").limit(1).maybeSingle();
  await supabase.from("negocios").insert({
    titulo: `${nome}${imovel ? ` — ${codigo}` : ""}`,
    contato_id: contatoId,
    imovel_id: imovel?.id ?? null,
    corretor_id: corretor,
    etapa_id: etapa?.id ?? null,
    tipo: interesse === "locacao" ? "locacao" : "venda",
  });

  return NextResponse.json({ ok: true, contato_id: contatoId }, { status: 201, headers: CORS });
}
