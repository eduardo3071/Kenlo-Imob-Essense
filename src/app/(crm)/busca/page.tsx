import Link from "next/link";
import { getSessao } from "@/lib/auth";
import { Cabecalho, Secao, Selo, corTemperatura } from "@/components/ui";
import { ROTULOS, limparBusca } from "@/lib/format";
import type { Contato, Imovel } from "@/lib/types";
import { CardImovel } from "../imoveis/card-imovel";

export const metadata = { title: "Busca" };

export default async function Busca({ searchParams }: PageProps<"/busca">) {
  const sp = await searchParams;
  const termo = limparBusca(typeof sp.q === "string" ? sp.q : "");
  const { supabase } = await getSessao();
  if (!termo) return <Cabecalho titulo="Busca" subtitulo="Digite algo na barra de busca." />;

  const [contatos, imoveis, negocios] = await Promise.all([
    supabase.from("contatos").select("*").or(`nome.ilike.%${termo}%,email.ilike.%${termo}%,telefone.ilike.%${termo}%,cpf_cnpj.ilike.%${termo}%`).limit(20),
    supabase.from("imoveis").select("*").or(`codigo.ilike.%${termo}%,titulo.ilike.%${termo}%,bairro.ilike.%${termo}%,endereco.ilike.%${termo}%`).limit(12),
    supabase.from("negocios").select("id,titulo,status").ilike("titulo", `%${termo}%`).limit(20),
  ]);

  return (
    <>
      <Cabecalho titulo={`Resultados para “${termo}”`} />
      <div className="space-y-6">
        <Secao titulo={`Contatos (${(contatos.data ?? []).length})`}>
          {((contatos.data ?? []) as Contato[]).map((c) => (
            <Link key={c.id} href={`/contatos/${c.id}`} className="flex items-center justify-between border-b border-black/5 py-2 last:border-0 hover:bg-verde-50/50">
              <span>
                <span className="link">{c.nome}</span> <span className="text-xs text-grafite/50">{c.telefone ?? c.email}</span>
              </span>
              <Selo cor={corTemperatura[c.temperatura]}>{ROTULOS.tipoContato[c.tipo]}</Selo>
            </Link>
          ))}
          {(contatos.data ?? []).length === 0 && <p className="text-sm text-grafite/50">Nenhum contato.</p>}
        </Secao>
        <Secao titulo={`Negócios (${(negocios.data ?? []).length})`}>
          {(negocios.data ?? []).map((n) => (
            <Link key={n.id} href={`/funil/${n.id}`} className="link block py-1">
              {n.titulo}
            </Link>
          ))}
          {(negocios.data ?? []).length === 0 && <p className="text-sm text-grafite/50">Nenhum negócio.</p>}
        </Secao>
        <Secao titulo={`Imóveis (${(imoveis.data ?? []).length})`}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {((imoveis.data ?? []) as Imovel[]).map((i) => (
              <CardImovel key={i.id} imovel={i} compacto />
            ))}
          </div>
          {(imoveis.data ?? []).length === 0 && <p className="text-sm text-grafite/50">Nenhum imóvel.</p>}
        </Secao>
      </div>
    </>
  );
}
