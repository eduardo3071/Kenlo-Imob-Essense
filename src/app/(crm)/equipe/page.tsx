import { redirect } from "next/navigation";
import { getEquipe, getSessao } from "@/lib/auth";
import { secretKeyConfigurada } from "@/lib/supabase/server";
import { BotaoEnviar, Janela } from "@/components/client";
import { Cabecalho, Selo } from "@/components/ui";
import { ROTULOS } from "@/lib/format";
import { atualizarMembro } from "./actions";
import { NovoUsuario } from "./formularios";
import { UserPlus } from "lucide-react";

export const metadata = { title: "Equipe" };

export default async function EquipePage() {
  const { isAdmin, user } = await getSessao();
  if (!isAdmin) redirect("/");
  const equipe = await getEquipe();
  const temServiceRole = secretKeyConfigurada();

  return (
    <>
      <Cabecalho
        titulo="Equipe"
        subtitulo="Corretores, gerentes e administradores com acesso ao CRM"
        acoes={
          temServiceRole ? (
            <Janela titulo="Novo usuário" largura="max-w-lg" botao={<><UserPlus size={16} /> Novo usuário</>}>
              <NovoUsuario />
            </Janela>
          ) : (
            <span className="text-xs text-grafite/50">Configure SUPABASE_SECRET_KEY (Secret key do Supabase) para criar usuários por aqui.</span>
          )
        }
      />
      <div className="card overflow-x-auto">
        <table className="tabela">
          <thead>
            <tr>
              <th>Nome</th>
              <th>E-mail</th>
              <th>CRECI</th>
              <th>Cargo</th>
              <th>Meta mensal (R$)</th>
              <th>Ativo</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {equipe.map((p) => (
              <tr key={p.id}>
                <td>
                  {p.nome} {p.id === user.id && <Selo cor="cobre">você</Selo>}
                </td>
                <td>{p.email}</td>
                <td colSpan={5} className="p-0">
                  <form action={atualizarMembro} className="grid grid-cols-[8rem_10rem_9rem_4rem_auto] items-center gap-3 px-4 py-2">
                    <input type="hidden" name="id" value={p.id} />
                    <input name="creci" defaultValue={p.creci ?? ""} className="campo py-1.5" />
                    <select name="cargo" defaultValue={p.cargo} className="campo py-1.5" disabled={p.id === user.id}>
                      {Object.entries(ROTULOS.cargo).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    {p.id === user.id && <input type="hidden" name="cargo" value={p.cargo} />}
                    <input name="meta_mensal" inputMode="decimal" defaultValue={p.meta_mensal ?? ""} className="campo py-1.5" />
                    <input type="checkbox" name="ativo" defaultChecked={p.ativo} disabled={p.id === user.id} className="size-4 accent-verde-900" />
                    {p.id === user.id && <input type="hidden" name="ativo" value="on" />}
                    <BotaoEnviar className="btn-secundario btn-sm" pendente="…">
                      Salvar
                    </BotaoEnviar>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
