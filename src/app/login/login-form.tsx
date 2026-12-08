"use client";

import { useActionState, useState } from "react";
import { entrar, recuperarSenha } from "./actions";

export function LoginForm({ next, erroInicial }: { next: string; erroInicial?: string }) {
  const [modo, setModo] = useState<"entrar" | "recuperar">("entrar");
  const [estado, acao, pendente] = useActionState(modo === "entrar" ? entrar : recuperarSenha, {
    erro: erroInicial,
    ok: undefined as string | undefined,
  });

  return (
    <form action={acao} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <div>
        <label className="rotulo" htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="campo" placeholder="voce@essenseimoveis.com.br" />
      </div>
      {modo === "entrar" && (
        <div>
          <label className="rotulo" htmlFor="senha">Senha</label>
          <input id="senha" name="senha" type="password" required autoComplete="current-password" className="campo" />
        </div>
      )}
      {estado?.erro && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{estado.erro}</p>}
      {estado?.ok && <p className="rounded-xl bg-verde-100 px-3 py-2 text-sm text-verde-900">{estado.ok}</p>}
      <button className="btn-primario w-full py-2.5" disabled={pendente}>
        {pendente ? "Aguarde…" : modo === "entrar" ? "Entrar" : "Enviar link de recuperação"}
      </button>
      <button
        type="button"
        onClick={() => setModo(modo === "entrar" ? "recuperar" : "entrar")}
        className="w-full text-center text-sm text-verde-700 hover:underline"
      >
        {modo === "entrar" ? "Esqueci minha senha" : "Voltar para o login"}
      </button>
    </form>
  );
}
