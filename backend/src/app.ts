import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import { ErrosFilter } from "./comum/erros.filter";

const UI = "https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.34.1";

/** Monta a aplicação Nest (usada pelo servidor local e pela função da Vercel). */
export async function criarApp() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ["error", "warn"] });
  app.useBodyParser("json", { limit: "4mb" });
  app.useBodyParser("urlencoded", { limit: "4mb", extended: true });
  // Leads chegam do site público e do n8n; o resto exige o token do usuário, então CORS aberto não expõe dados.
  app.enableCors({ origin: true, methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"], allowedHeaders: ["Content-Type", "Authorization"] });
  app.disable("x-powered-by");
  app.useGlobalFilters(new ErrosFilter());

  // Documentação OpenAPI / Swagger UI na raiz (os arquivos da interface vêm do CDN, o que funciona na Vercel).
  const config = new DocumentBuilder()
    .setTitle("API do CRM Essense")
    .setDescription(
      "Backend do CRM Essense Imóveis (NestJS + Supabase).\n\n" +
        "**Como testar:** abra `POST /auth/login` (em *Sessão, equipe e busca*), envie seu e-mail e senha do CRM, " +
        "copie o `access_token` e clique em **Authorize** (campo *bearer*). As rotas agem como você: valem as mesmas permissões do CRM.\n\n" +
        "`/leads` usa o token de integração (`LEADS_API_TOKEN`, campo *token-leads*).",
    )
    .setVersion("1.0")
    .addBearerAuth({ type: "http", scheme: "bearer", bearerFormat: "JWT", description: "access_token do Supabase Auth (POST /auth/login)" })
    .addBearerAuth({ type: "http", scheme: "bearer", description: "LEADS_API_TOKEN" }, "token-leads")
    .build();
  const documento = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("/", app, documento, {
    jsonDocumentUrl: "openapi.json",
    yamlDocumentUrl: "openapi.yaml",
    customSiteTitle: "API do CRM Essense",
    customfavIcon: "https://essense-crm.vercel.app/favicon.ico",
    customCssUrl: `${UI}/swagger-ui.css`,
    customJs: [`${UI}/swagger-ui-bundle.js`, `${UI}/swagger-ui-standalone-preset.js`],
    swaggerOptions: { persistAuthorization: true, docExpansion: "none", tagsSorter: "alpha", operationsSorter: "alpha" },
  });

  await app.init();
  return app;
}
