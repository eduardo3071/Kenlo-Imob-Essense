import { getSessao } from "@/lib/auth";
import { Cabecalho, Secao } from "@/components/ui";
import { ROTULOS } from "@/lib/format";
import { MeuPerfil } from "../equipe/formularios";

export const metadata = { title: "Meu perfil" };

export default async function PerfilPage() {
  const { profile } = await getSessao();
  return (
    <>
      <Cabecalho titulo="Meu perfil" subtitulo={`${ROTULOS.cargo[profile.cargo]} · ${profile.email ?? ""}`} />
      <Secao titulo="Dados pessoais e senha" className="max-w-2xl">
        <MeuPerfil perfil={profile} />
      </Secao>
    </>
  );
}
