import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AgendaController } from "./agenda/agenda.controller";
import { AuthGuard } from "./comum/auth.guard";
import { SupabaseService } from "./comum/supabase.service";
import { ConfiguracoesController, KenloController } from "./configuracoes/configuracoes.controller";
import { ContatosController, InteracoesController } from "./contatos/contatos.controller";
import { ContratosController } from "./contratos/contratos.controller";
import { EquipeController } from "./equipe/equipe.controller";
import { GeralController } from "./geral/geral.controller";
import { ImoveisController } from "./imoveis/imoveis.controller";
import { LeadsController } from "./leads/leads.controller";
import { NegociosController } from "./negocios/negocios.controller";
import { PainelController } from "./painel/painel.controller";
import { PropostasController } from "./propostas/propostas.controller";

@Module({
  controllers: [
    GeralController,
    PainelController,
    ContatosController,
    InteracoesController,
    NegociosController,
    ImoveisController,
    AgendaController,
    PropostasController,
    ContratosController,
    EquipeController,
    ConfiguracoesController,
    KenloController,
    LeadsController,
  ],
  providers: [SupabaseService, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
