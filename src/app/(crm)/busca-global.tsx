"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";

export function BuscaGlobal() {
  const router = useRouter();
  return (
    <form
      className="relative w-full max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        const q = new FormData(e.currentTarget).get("q")?.toString().trim();
        if (q) router.push(`/busca?q=${encodeURIComponent(q)}`);
      }}
    >
      <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-grafite/40" />
      <input name="q" placeholder="Buscar leads, imóveis, código…" className="campo rounded-full bg-white pl-9" />
    </form>
  );
}
