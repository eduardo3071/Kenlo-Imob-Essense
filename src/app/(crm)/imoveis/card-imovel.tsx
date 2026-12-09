import Link from "next/link";
import { BedDouble, Car, Maximize2, Bath } from "lucide-react";
import { Selo, corStatusImovel } from "@/components/ui";
import { ROTULOS, moeda, numero } from "@/lib/format";
import type { Imovel } from "@/lib/types";

export function precoPrincipal(i: Imovel) {
  if (i.finalidade === "locacao") return i.valor_locacao ? `${moeda(i.valor_locacao)}/mês` : "Consulte";
  return i.valor_venda ? moeda(i.valor_venda) : i.valor_locacao ? `${moeda(i.valor_locacao)}/mês` : "Consulte";
}

export function CardImovel({ imovel: i, compacto = false }: { imovel: Imovel; compacto?: boolean }) {
  const foto = i.fotos?.[0];
  return (
    <Link href={`/imoveis/${i.id}`} className="card group block overflow-hidden transition-shadow hover:shadow-lg">
      <div className={`relative ${compacto ? "aspect-[16/10]" : "aspect-[4/3]"} overflow-hidden bg-verde-50`}>
        {foto ? (
          <img src={foto} alt={i.titulo} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className="grid size-full place-items-center">
            <img src="/brand/isotipo-verde.png" alt="" className="h-12 opacity-20" />
          </div>
        )}
        <div className="absolute top-3 left-3 flex gap-1.5">
          <Selo cor={corStatusImovel[i.status]}>{ROTULOS.statusImovel[i.status]}</Selo>
          {i.destaque && <Selo cor="cobre">Destaque</Selo>}
        </div>
        {i.codigo && <span className="absolute right-3 bottom-3 rounded-md bg-black/55 px-2 py-0.5 text-[0.6875rem] text-white">{i.codigo}</span>}
      </div>
      <div className="p-4">
        <p className="text-xs tracking-wide text-cobre-600 uppercase">
          {i.tipo} · {ROTULOS.finalidade[i.finalidade]}
        </p>
        <p className="mt-1 line-clamp-1 font-medium text-verde-900">{i.titulo}</p>
        <p className="line-clamp-1 text-xs text-grafite/55">{[i.bairro, i.cidade].filter(Boolean).join(", ") || "Endereço não informado"}</p>
        <p className="mt-2 text-lg font-medium text-verde-900">{precoPrincipal(i)}</p>
        {!compacto && (
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-black/5 pt-3 text-xs text-grafite/70">
            {i.area_util != null && (
              <span className="flex items-center gap-1">
                <Maximize2 size={13} /> {numero(i.area_util)} m²
              </span>
            )}
            {i.quartos != null && (
              <span className="flex items-center gap-1">
                <BedDouble size={13} /> {i.quartos} {i.quartos === 1 ? "quarto" : "quartos"}
              </span>
            )}
            {i.banheiros != null && (
              <span className="flex items-center gap-1">
                <Bath size={13} /> {i.banheiros}
              </span>
            )}
            {i.vagas != null && (
              <span className="flex items-center gap-1">
                <Car size={13} /> {i.vagas}
              </span>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}
