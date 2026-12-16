const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const num = new Intl.NumberFormat("pt-BR");
const TZ = "America/Sao_Paulo";

export const moeda = (v: number | null | undefined) => (v == null ? "—" : brl.format(Number(v)));
export const numero = (v: number | null | undefined) => (v == null ? "—" : num.format(Number(v)));
export const moedaCompacta = (v: number | null | undefined) => {
  if (v == null) return "—";
  const n = Number(v);
  if (n >= 1_000_000) return `R$ ${(n / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (n >= 1_000) return `R$ ${(n / 1_000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} mil`;
  return brl.format(n);
};

export const data = (v: string | null | undefined) => {
  if (!v) return "—";
  const d = v.length === 10 ? new Date(`${v}T12:00:00`) : new Date(v);
  return d.toLocaleDateString("pt-BR", { timeZone: TZ });
};
export const dataHora = (v: string | null | undefined) =>
  v
    ? new Date(v).toLocaleString("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "—";
export const hora = (v: string) => new Date(v).toLocaleTimeString("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });

/** Converte "1.234,56", "1234.56" ou "R$ 1.234" em número. */
export function parseNumero(v: FormDataEntryValue | null | undefined): number | null {
  if (v == null) return null;
  let s = String(v).trim().replace(/[R$\s]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if ((s.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export const texto = (v: FormDataEntryValue | null | undefined) => {
  const s = v == null ? "" : String(v).trim();
  return s === "" ? null : s;
};

export const inteiro = (v: FormDataEntryValue | null | undefined) => {
  const n = parseNumero(v);
  return n == null ? null : Math.round(n);
};

/** Limpa texto de busca para uso seguro em filtros .or() do Supabase. */
export const limparBusca = (v: string) => v.replace(/[,()%*\\:"']/g, " ").trim().slice(0, 80);

export const soDigitos = (v: string | null | undefined) => (v ?? "").replace(/\D/g, "");

export function linkWhatsapp(tel: string | null | undefined, msg?: string) {
  let d = soDigitos(tel);
  if (!d) return null;
  if (d.length <= 11) d = `55${d}`;
  return `https://wa.me/${d}${msg ? `?text=${encodeURIComponent(msg)}` : ""}`;
}

/** Valor de input datetime-local (horário de Brasília) -> ISO UTC. */
export function localParaISO(v: FormDataEntryValue | null) {
  const s = texto(v);
  if (!s) return null;
  return new Date(`${s}:00-03:00`).toISOString();
}
/** ISO -> valor para input datetime-local no horário de Brasília. */
export function isoParaLocal(v: string | null | undefined) {
  if (!v) return "";
  const d = new Date(new Date(v).getTime() - 3 * 3600_000);
  return d.toISOString().slice(0, 16);
}

export const ROTULOS = {
  tipoContato: { lead: "Lead", cliente: "Cliente", proprietario: "Proprietário" },
  temperatura: { frio: "Frio", morno: "Morno", quente: "Quente" },
  interesse: { compra: "Compra", locacao: "Locação", ambos: "Compra e locação", venda_imovel: "Vender imóvel" },
  finalidade: { venda: "Venda", locacao: "Locação", venda_locacao: "Venda e locação" },
  statusImovel: { disponivel: "Disponível", reservado: "Reservado", vendido: "Vendido", alugado: "Alugado", inativo: "Inativo" },
  statusNegocio: { aberto: "Em andamento", ganho: "Ganho", perdido: "Perdido" },
  tipoAtividade: { ligacao: "Ligação", visita: "Visita", reuniao: "Reunião", email: "E-mail", whatsapp: "WhatsApp", tarefa: "Tarefa" },
  statusProposta: { rascunho: "Rascunho", enviada: "Enviada", contraproposta: "Contraproposta", aceita: "Aceita", recusada: "Recusada" },
  tipoContrato: { venda: "Compra e venda", locacao: "Locação", administracao: "Administração" },
  statusContrato: { rascunho: "Rascunho", assinado: "Assinado", vigente: "Vigente", encerrado: "Encerrado", cancelado: "Cancelado" },
  cargo: { admin: "Administrador", gerente: "Gerente", corretor: "Corretor" },
} as const;

export const ORIGENS = ["Site", "WhatsApp", "Instagram", "Facebook", "Google", "ZAP Imóveis", "Viva Real", "OLX", "Imovelweb", "Chaves na Mão", "Indicação", "Placa", "Telefone", "Plantão", "Kenlo", "Manual"];
export const TIPOS_IMOVEL = ["Apartamento", "Casa", "Casa em condomínio", "Cobertura", "Sobrado", "Terreno", "Lote", "Sala comercial", "Loja", "Galpão", "Chácara", "Sítio", "Fazenda", "Flat", "Kitnet", "Studio", "Prédio", "Ponto comercial"];
