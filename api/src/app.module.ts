import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { limiteAuthPorIp, limiteGlobal } from './config/throttle';
import { ThrottlerTurmaGuard } from './shared/guards/throttler-turma.guard';
import { validarEnv } from './config/env.validation';
import { HealthController, VivoController } from './health.controller';
import { EmailsModule } from './modules/emails/emails.module';
import { DemoModule } from './modules/demo/demo.module';
import { AgoraGrupoModule } from './modules/agora/agora-grupo.module';
import { AdminOperacaoModule } from './modules/admin-operacao/admin-operacao.module';
import { AgendaModule } from './modules/agenda/agenda.module';
import { DiaDModule } from './modules/dia-d/dia-d.module';
import { AuditoriaModule } from './modules/auditoria/auditoria.module';
import { AuthModule } from './modules/auth/auth.module';
import { CuponsModule } from './modules/cupons/cupons.module';
import { BuscaModule } from './modules/busca/busca.module';
import { ChatModule } from './modules/chat/chat.module';
import { ConversasModule } from './modules/conversas/conversas.module';
import { DenunciasModule } from './modules/denuncias/denuncias.module';
import { ContaModule } from './modules/conta/conta.module';
import { AvaliacoesModule } from './modules/avaliacoes/avaliacoes.module';
import { CancelamentosModule } from './modules/cancelamentos/cancelamentos.module';
import { ContratacoesModule } from './modules/contratacoes/contratacoes.module';
import { ConvidadosModule } from './modules/convidados/convidados.module';
import { EquipeModule } from './modules/equipe/equipe.module';
import { EventosModule } from './modules/eventos/eventos.module';
import { FavoritosModule } from './modules/favoritos/favoritos.module';
import { PortfolioModule } from './modules/portfolio/portfolio.module';
import { FornecedoresModule } from './modules/fornecedores/fornecedores.module';
import { ModeracaoModule } from './modules/moderacao/moderacao.module';
import { PublicoModule } from './modules/publico/publico.module';
import { AdminGestaoModule } from './modules/admin/admin.module';
import { AgoraModule } from './modules/agora/agora.module';
import { AdminAgoraModule } from './modules/agora/admin/admin-agora.module';
import { RecomendacoesModule } from './modules/recomendacoes/recomendacoes.module';
import { LocalidadesModule } from './modules/localidades/localidades.module';
import { NotificacoesModule } from './modules/notificacoes/notificacoes.module';
import { OcorrenciasModule } from './modules/ocorrencias/ocorrencias.module';
import { OrcamentoModule } from './modules/orcamento/orcamento.module';
import { PagamentosModule } from './modules/pagamentos/pagamentos.module';
import { PropostasModule } from './modules/propostas/propostas.module';
import { MoodboardModule } from './modules/moodboard/moodboard.module';
import { CombosModule } from './modules/combos/combos.module';
import { ServicosModule } from './modules/servicos/servicos.module';
import { SolicitacoesModule } from './modules/solicitacoes/solicitacoes.module';
import { TarefasModule } from './modules/tarefas/tarefas.module';
import { UsuariosModule } from './modules/usuarios/usuarios.module';
import { ArmazenamentoModule } from './shared/armazenamento/armazenamento.module';
import { MailModule } from './shared/mail/mail.module';
import { contextoRequisicao } from './shared/contexto/contexto-requisicao';
import { PrismaModule } from './shared/prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validarEnv }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([
      { name: 'default', ttl: 60_000, limit: () => limiteGlobal() },
      { name: 'auth-ip', ttl: 60_000, limit: () => limiteAuthPorIp(), skipIf: ThrottlerTurmaGuard.pularAuthIp },
    ]),
    PrismaModule,
    ArmazenamentoModule,
    MailModule,
    AuditoriaModule,
    UsuariosModule,
    AuthModule,
    EventosModule,
    // Antes de FornecedoresModule: `GET /fornecedores/portfolio` precisa vir antes de `GET /fornecedores/:id`.
    PortfolioModule,
    FornecedoresModule,
    ServicosModule,
    PagamentosModule,
    SolicitacoesModule,
    PropostasModule,
    MoodboardModule,
    CombosModule,
    ContratacoesModule,
    CancelamentosModule,
    AvaliacoesModule,
    OcorrenciasModule,
    NotificacoesModule,
    ConversasModule,
    CuponsModule,
    BuscaModule,
    ChatModule,
    OrcamentoModule,
    TarefasModule,
    AgendaModule,
    EquipeModule,
    ConvidadosModule,
    DenunciasModule,
    ModeracaoModule,
    LocalidadesModule,
    FavoritosModule,
    ContaModule,
    PublicoModule,
    AgoraModule,
    AdminAgoraModule,
    EmailsModule,
    DemoModule,
    AgoraGrupoModule,
    AdminOperacaoModule,
    AdminGestaoModule,
    DiaDModule,
    RecomendacoesModule,
  ],
  controllers: [HealthController, VivoController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerTurmaGuard }],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(contextoRequisicao).forRoutes('*');
  }
}
