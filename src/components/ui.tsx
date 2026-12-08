import Link from "next/link";
import type { ReactNode } from "react";

export function Cabecalho({ titulo, subtitulo, acoes }: { titulo: string; subtitulo?: ReactNode; acoes?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-medium text-verde-900">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-sm text-grafite/60">{subtitulo}</p>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </div>
  );
}

const CORES: Record<string, string> = {
  verde: "bg-verde-100 text-verde-900",
  cobre: "bg-cobre-100 text-cobre-600",
  cinza: "bg-nevoa text-grafite",
  vermelho: "bg-red-50 text-red-700",
  azul: "bg-sky-50 text-sky-800",
  amarelo: "bg-amber-50 text-amber-800",
  escuro: "bg-verde-900 text-white",
};

export function Selo({ children, cor = "cinza" }: { children: ReactNode; cor?: keyof typeof CORES | string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${CORES[cor] ?? CORES.cinza}`}>
      {children}
    </span>
  );
}

export const corTemperatura = { frio: "azul", morno: "amarelo", quente: "vermelho" } as const;
export const corStatusImovel = { disponivel: "verde", reservado: "amarelo", vendido: "escuro", alugado: "escuro", inativo: "cinza" } as const;
export const corStatusNegocio = { aberto: "azul", ganho: "verde", perdido: "vermelho" } as const;
export const corStatusContrato = { rascunho: "cinza", assinado: "cobre", vigente: "verde", encerrado: "escuro", cancelado: "vermelho" } as const;
export const corStatusProposta = { rascunho: "cinza", enviada: "azul", contraproposta: "amarelo", aceita: "verde", recusada: "vermelho" } as const;

export function Indicador({ rotulo, valor, detalhe, href }: { rotulo: string; valor: ReactNode; detalhe?: ReactNode; href?: string }) {
  const corpo = (
    <div className="card h-full p-5 transition-shadow hover:shadow-md">
      <p className="text-xs font-medium tracking-wide text-grafite/60 uppercase">{rotulo}</p>
      <p className="mt-2 text-2xl font-medium text-verde-900 tabular-nums">{valor}</p>
      {detalhe && <p className="mt-1 text-xs text-grafite/60">{detalhe}</p>}
    </div>
  );
  return href ? <Link href={href}>{corpo}</Link> : corpo;
}

export function Vazio({ titulo, texto, acao }: { titulo: string; texto?: string; acao?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center justify-center px-6 py-14 text-center">
      <img src="/brand/isotipo-verde.png" alt="" aria-hidden className="mb-4 h-12 w-auto opacity-30" />
      <p className="font-medium text-verde-900">{titulo}</p>
      {texto && <p className="mt-1 max-w-md text-sm text-grafite/60">{texto}</p>}
      {acao && <div className="mt-5">{acao}</div>}
    </div>
  );
}

export function Campo({ rotulo, children, className = "" }: { rotulo: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="rotulo">{rotulo}</span>
      {children}
    </label>
  );
}

export function Secao({ titulo, acoes, children, className = "" }: { titulo: string; acoes?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card p-5 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-medium text-verde-900">{titulo}</h2>
        {acoes}
      </div>
      {children}
    </section>
  );
}

export function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-grafite/50">{rotulo}</dt>
      <dd className="mt-0.5 text-sm">{children ?? "—"}</dd>
    </div>
  );
}
