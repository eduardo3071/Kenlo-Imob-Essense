"use client";

import { Printer } from "lucide-react";

export function BotaoImprimir() {
  return (
    <button type="button" className="btn-cobre" onClick={() => window.print()}>
      <Printer size={16} /> Imprimir / PDF
    </button>
  );
}
