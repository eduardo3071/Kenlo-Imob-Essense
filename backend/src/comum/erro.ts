import { BadRequestException, NotFoundException } from "@nestjs/common";
import type { PostgrestError } from "@supabase/supabase-js";

/** Erro do banco vira resposta 400 com a mensagem (as telas mostram o texto). */
export function falhou(error: PostgrestError | null, mensagens: Record<string, string> = {}) {
  if (!error) return;
  throw new BadRequestException(mensagens[error.code] ?? error.message);
}

export function existe<T>(v: T | null | undefined, oque = "Registro"): T {
  if (v == null) throw new NotFoundException(`${oque} não encontrado.`);
  return v;
}
