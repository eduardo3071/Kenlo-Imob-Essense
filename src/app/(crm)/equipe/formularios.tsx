"use client";

import { useActionState } from "react";
import { criarUsuario, atualizarPerfil } from "./actions";
import type { Profile } from "@/lib/types";

const Msg = ({ e }: { e: { ok?: string; erro?: string } }) => (
  <>
    {e.ok && <p className="rounded-xl bg-verde-100 p-3 text-sm text-verde-900">{e.ok}</p>}
    {e.erro && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{e.erro}</p>}
  </>
);

export function NovoUsuario() {
  const [estado, acao, pendente] = useActionState(criarUsuario, {});
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-2">
      <label className="sm:col-span-2">
        <span className="rotulo">Nome</span>
        <input name="nome" required className="campo" />
      </label>
      <label>
        <span className="rotulo">E-mail</span>
        <input name="email" type="email" required className="campo" />
      </label>
      <label>
        <span className="rotulo">Senha provisória</span>
        <input name="senha" type="text" required minLength={8} autoComplete="new-password" className="campo" />
      </label>
      <label>
        <span className="rotulo">Telefone</span>
        <input name="telefone" className="campo" />
      </label>
      <label>
        <span className="rotulo">CRECI</span>
        <input name="creci" className="campo" />
      </label>
      <label className="sm:col-span-2">
        <span className="rotulo">Cargo</span>
        <select name="cargo" className="campo" defaultValue="corretor">
          <option value="corretor">Corretor</option>
          <option value="gerente">Gerente</option>
          <option value="admin">Administrador</option>
        </select>
      </label>
      <div className="space-y-2 sm:col-span-2">
        <Msg e={estado} />
        <button className="btn-primario" disabled={pendente}>
          {pendente ? "Criando…" : "Criar usuário"}
        </button>
      </div>
    </form>
  );
}

export function MeuPerfil({ perfil }: { perfil: Profile }) {
  const [estado, acao, pendente] = useActionState(atualizarPerfil, {});
  return (
    <form action={acao} className="grid gap-4 sm:grid-cols-2">
      <label className="sm:col-span-2">
        <span className="rotulo">Nome</span>
        <input name="nome" defaultValue={perfil.nome} required className="campo" />
      </label>
      <label>
        <span className="rotulo">Telefone</span>
        <input name="telefone" defaultValue={perfil.telefone ?? ""} className="campo" />
      </label>
      <label>
        <span className="rotulo">CRECI</span>
        <input name="creci" defaultValue={perfil.creci ?? ""} className="campo" />
      </label>
      <label>
        <span className="rotulo">Meta mensal de vendas (R$)</span>
        <input name="meta_mensal" inputMode="decimal" defaultValue={perfil.meta_mensal ?? ""} className="campo" />
      </label>
      <label>
        <span className="rotulo">Nova senha (opcional)</span>
        <input name="senha" type="password" minLength={8} autoComplete="new-password" className="campo" />
      </label>
      <div className="space-y-2 sm:col-span-2">
        <Msg e={estado} />
        <button className="btn-primario" disabled={pendente}>
          {pendente ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </form>
  );
}
