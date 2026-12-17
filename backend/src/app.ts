import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module";

/** Monta a aplicação Nest (usada pelo servidor local e pela função da Vercel). */
export async function criarApp() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ["error", "warn"] });
  app.useBodyParser("json", { limit: "4mb" });
  app.useBodyParser("urlencoded", { limit: "4mb", extended: true });
  // Leads chegam do site público e do n8n; o resto exige o token do usuário, então CORS aberto não expõe dados.
  app.enableCors({ origin: true, methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"], allowedHeaders: ["Content-Type", "Authorization"] });
  app.disable("x-powered-by");
  await app.init();
  return app;
}
