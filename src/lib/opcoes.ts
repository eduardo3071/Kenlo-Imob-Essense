import "server-only";
import { cache } from "react";
import { api } from "@/lib/api";
import type { Etapa } from "@/lib/types";

type Opcao = { id: string; rotulo: string };

/** Listas usadas nos selects dos formulários. */
export const getOpcoes = cache(() => api<{ contatos: Opcao[]; imoveis: Opcao[]; etapas: Etapa[] }>("/opcoes"));
