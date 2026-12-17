import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from "@nestjs/common";
import type { Response } from "express";

/** Erros inesperados: registra no log da Vercel e devolve o motivo (sem detalhes internos como a pilha). */
@Catch()
export class ErrosFilter implements ExceptionFilter {
  catch(erro: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (erro instanceof HttpException) {
      res.status(erro.getStatus()).json(erro.getResponse());
      return;
    }
    console.error("Erro inesperado na API:", erro);
    const motivo = erro instanceof Error ? `${erro.name}: ${erro.message}` : String(erro);
    res.status(500).json({ statusCode: 500, error: "Internal Server Error", message: `Erro interno na API do CRM (${motivo.slice(0, 300)})` });
  }
}

