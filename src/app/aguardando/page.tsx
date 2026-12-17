import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { sair } from "../login/actions";

export const metadata = { title: "Aguardando aprovação" };

export default async function Aguardando() {
  const { user, profile: perfil } = await getMe();
  if (perfil.ativo) redirect("/");

  return (
    <main className="grid min-h-screen place-items-center bg-verde-900 p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-xl">
        <img src="/brand/logo-vertical.png" alt="Essense Negócios Imobiliários" className="mx-auto mb-6 h-24 w-auto" />
        <h1 className="text-xl font-medium text-verde-900">Acesso aguardando aprovação</h1>
        <p className="mt-3 text-sm text-grafite/70">
          Olá{perfil.nome ? `, ${perfil.nome.split(" ")[0]}` : ""}! Sua solicitação de acesso ao CRM Essense foi recebida. Um administrador precisa
          liberar o seu usuário na tela <b>Equipe</b>. Assim que for aprovado, é só entrar de novo.
        </p>
        <p className="mt-3 text-xs text-grafite/50">{user.email}</p>
        <form action={sair} className="mt-6">
          <button className="btn-secundario w-full">Sair</button>
        </form>
      </div>
    </main>
  );
}
