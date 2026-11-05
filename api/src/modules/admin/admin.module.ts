import { Module, forwardRef } from '@nestjs/common';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { AdminGestaoController } from './controller/admin-gestao.controller';
import { AdminCatalogoService } from './service/admin-catalogo.service';
import { AdminComunicadosService } from './service/admin-comunicados.service';
import { AdminFichaService } from './service/admin-ficha.service';
import { AdminLgpdService } from './service/admin-lgpd.service';
import { AdminQualidadeService } from './service/admin-qualidade.service';
import { AdminSaudeService } from './service/admin-saude.service';
import { ConfiguracoesPlataformaService } from './service/configuracoes-plataforma.service';
import { ErrosSistemaService } from './service/erros-sistema.service';

@Module({
  imports: [
    AuditoriaModule,
    forwardRef(() => NotificacoesModule),
  ],
  controllers: [AdminGestaoController],
  providers: [
    ConfiguracoesPlataformaService,
    AdminComunicadosService,
    AdminCatalogoService,
    AdminFichaService,
    AdminQualidadeService,
    AdminLgpdService,
    AdminSaudeService,
    ErrosSistemaService,
  ],
  exports: [
    ConfiguracoesPlataformaService,
    AdminComunicadosService,
    AdminCatalogoService,
    AdminFichaService,
    AdminQualidadeService,
    AdminLgpdService,
    AdminSaudeService,
    ErrosSistemaService,
  ],
})
export class AdminGestaoModule {}
