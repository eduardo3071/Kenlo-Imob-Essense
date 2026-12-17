import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/server";
import { receber, type Entrada } from "@/lib/integracoes";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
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

/** Abrir o endereço no navegador (GET) só mostra que a API está no ar; os dados chegam por POST. */
export function GET() {
  return NextResponse.json(
    {
      ok: true,
      api: "Entrada de leads do CRM Essense",
      como_usar: "Envie os dados com POST e o cabeçalho Authorization: Bearer <LEADS_API_TOKEN>. Abrir no navegador não envia nada.",
      token_configurado: Boolean(process.env.LEADS_API_TOKEN),
    },
    { headers: CORS },
  );
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

/** Recebe leads do site, pedidos do WhatsApp e status do Portal da Equipe (ver src/lib/integracoes.ts). */
export async function POST(req: NextRequest) {
  if (!autorizado(req)) return NextResponse.json({ erro: "Não autorizado" }, { status: 401, headers: CORS });

  let corpo: Record<string, unknown>;
  try {
    const tipo = req.headers.get("content-type") ?? "";
    corpo = tipo.includes("application/json") ? await req.json() : Object.fromEntries((await req.formData()).entries());
  } catch {
    return NextResponse.json({ erro: "Corpo inválido" }, { status: 400, headers: CORS });
  }
  // Aceita um item ou vários: { itens: [...] } (usado pela sincronização do n8n).
  const lista = Array.isArray(corpo.itens) ? (corpo.itens as Record<string, unknown>[]).slice(0, 200) : [corpo];
  const supabase = createAdminClient();
  const resultados = [];
  for (const item of lista) {
    try {
      resultados.push(await receber(supabase, ler(item)));
    } catch (e) {
      resultados.push({ ok: false, id_externo: ler(item).id_externo, erro: e instanceof Error ? e.message : "Falha" });
    }
  }
  if (!Array.isArray(corpo.itens)) {
    const r = resultados[0] as { ok: boolean; erro?: string };
    if (!r.ok) return NextResponse.json({ erro: r.erro }, { status: r.erro?.startsWith("Informe") ? 422 : 500, headers: CORS });
    return NextResponse.json(r, { status: 201, headers: CORS });
  }
  return NextResponse.json({ ok: true, resultados }, { status: 200, headers: CORS });
}

function ler(corpo: Record<string, unknown>): Entrada {
  const s = (k: string) => {
    const v = corpo[k];
    if (typeof v === "number") return String(v);
    return typeof v === "string" && v.trim() ? v.trim().slice(0, 2000) : null;
  };
  const b = (k: string) => (typeof corpo[k] === "boolean" ? (corpo[k] as boolean) : null);
  return {
    nome: s("nome") ?? s("name"),
    telefone: s("telefone") ?? s("phone") ?? s("whatsapp"),
    email: s("email"),
    cpf: s("cpf"),
    mensagem: s("mensagem") ?? s("message") ?? s("resumo"),
    codigo_imovel: s("codigo_imovel") ?? s("imovel"),
    interesse: s("interesse"),
    origem: s("origem"),
    fonte: s("fonte"),
    id_externo: s("id_externo"),
    assunto: s("assunto"),
    status: s("status"),
    responsavel: s("responsavel"),
    observacao: s("observacao"),
    criar_negocio: b("criar_negocio"),
    criar_tarefa: b("criar_tarefa"),
  };
}
