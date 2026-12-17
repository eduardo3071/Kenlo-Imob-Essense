/** Conversões dos dados que chegam dos formulários (sempre como texto) para o banco. */

type Valor = unknown;

export const texto = (v: Valor) => {
  const s = v == null ? "" : String(v).trim();
  return s === "" ? null : s;
};

/** Converte "1.234,56", "1234.56" ou "R$ 1.234" em número. */
export function parseNumero(v: Valor): number | null {
  if (v == null) return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let s = String(v).trim().replace(/[R$\s]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if ((s.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export const inteiro = (v: Valor) => {
  const n = parseNumero(v);
  return n == null ? null : Math.round(n);
};

/** Checkbox de formulário ("on") ou booleano. */
export const marcado = (v: Valor) => v === true || v === "on" || v === "true";

/** Limpa texto de busca para uso seguro em filtros .or() do Supabase. */
export const limparBusca = (v: Valor) =>
  String(v ?? "")
    .replace(/[,()%*\\:"']/g, " ")
    .trim()
    .slice(0, 80);

/** Valor de input datetime-local (horário de Brasília) -> ISO UTC. */
export function localParaISO(v: Valor) {
  const s = texto(v);
  if (!s) return null;
  return new Date(`${s}:00-03:00`).toISOString();
}

export const moeda = (v: number | null | undefined) =>
  v == null ? "—" : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(Number(v));

export const STATUS_PROPOSTA: Record<string, string> = {
  rascunho: "Rascunho",
  enviada: "Enviada",
  contraproposta: "Contraproposta",
  aceita: "Aceita",
  recusada: "Recusada",
};

/** Lista separada por vírgula, ponto e vírgula ou linha. */
export const lista = (v: Valor) =>
  Array.isArray(v)
    ? v.map((s) => String(s).trim()).filter(Boolean)
    : String(v ?? "")
        .split(/[\n,;]/)
        .map((s) => s.trim())
        .filter(Boolean);

/** Corpo dos formulários: { campo: valor }. */
export type Corpo = Record<string, unknown>;
