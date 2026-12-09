"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  Users,
  KanbanSquare,
  Building2,
  CalendarDays,
  FileSignature,
  HandCoins,
  BarChart3,
  UserCog,
  Settings,
  Menu as IconeMenu,
  X,
} from "lucide-react";

const ITENS = [
  { href: "/", rotulo: "Painel", icone: LayoutDashboard },
  { href: "/contatos", rotulo: "Leads e clientes", icone: Users },
  { href: "/funil", rotulo: "Funil de vendas", icone: KanbanSquare },
  { href: "/imoveis", rotulo: "Imóveis", icone: Building2 },
  { href: "/agenda", rotulo: "Agenda", icone: CalendarDays },
  { href: "/propostas", rotulo: "Propostas", icone: HandCoins },
  { href: "/contratos", rotulo: "Contratos", icone: FileSignature },
  { href: "/relatorios", rotulo: "Relatórios", icone: BarChart3 },
];
const ADMIN = [
  { href: "/equipe", rotulo: "Equipe", icone: UserCog },
  { href: "/configuracoes", rotulo: "Configurações", icone: Settings },
];

export function Menu({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const [aberto, setAberto] = useState(false);
  const ativo = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  const lista = (itens: typeof ITENS) =>
    itens.map(({ href, rotulo, icone: Icone }) => (
      <Link
        key={href}
        href={href}
        onClick={() => setAberto(false)}
        className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
          ativo(href) ? "bg-white/10 font-medium text-white" : "text-white/65 hover:bg-white/5 hover:text-white"
        }`}
      >
        <Icone size={18} className={ativo(href) ? "text-cobre" : ""} />
        {rotulo}
      </Link>
    ));

  const conteudo = (
    <>
      <Link href="/" className="mb-8 block px-2 pt-2">
        <img src="/brand/logo-horizontal-branco.png" alt="Essense Negócios Imobiliários" className="h-11 w-auto" />
      </Link>
      <nav className="flex flex-1 flex-col gap-1">
        {lista(ITENS)}
        {isAdmin && (
          <>
            <p className="mt-6 mb-1 px-3 text-[0.625rem] tracking-[0.2em] text-white/35 uppercase">Administração</p>
            {lista(ADMIN)}
          </>
        )}
      </nav>
    </>
  );

  return (
    <>
      <button
        className="fixed top-3 left-3 z-40 rounded-xl bg-verde-900 p-2 text-white shadow lg:hidden print:hidden"
        aria-label="Abrir menu"
        onClick={() => setAberto(true)}
      >
        <IconeMenu size={20} />
      </button>
      <aside className="sticky top-0 hidden h-screen print:!hidden w-64 shrink-0 flex-col bg-verde-900 p-4 lg:flex">{conteudo}</aside>
      {aberto && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <aside className="flex w-72 flex-col bg-verde-900 p-4">
            <button className="mb-2 self-end text-white/70" aria-label="Fechar menu" onClick={() => setAberto(false)}>
              <X size={20} />
            </button>
            {conteudo}
          </aside>
          <div className="flex-1 bg-black/40" onClick={() => setAberto(false)} />
        </div>
      )}
    </>
  );
}
