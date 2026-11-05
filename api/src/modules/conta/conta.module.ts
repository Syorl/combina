import { Module, forwardRef } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { AdminGestaoModule } from '../admin/admin.module';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { ArquivosPerfilController } from './controller/arquivos-perfil.controller';
import { ArquivosMarcaController, MarcaFornecedorController } from './controller/marca-fornecedor.controller';
import { ContaController } from './controller/conta.controller';
import { FotoPerfilService } from './service/foto-perfil.service';
import { IndicacaoService } from './service/indicacao.service';
import { MarcaFornecedorService } from './service/marca-fornecedor.service';
import { ArmazenamentoAnexosService } from '../chat/service/armazenamento-anexos.service';
import { ContaService } from './service/conta.service';

@Module({
  imports: [AuditoriaModule, NotificacoesModule, forwardRef(() => AdminGestaoModule)],
  controllers: [ContaController, ArquivosPerfilController, MarcaFornecedorController, ArquivosMarcaController],
  providers: [
    ContaService,
    FotoPerfilService,
    MarcaFornecedorService,
    IndicacaoService,
    ArmazenamentoAnexosService,
    JwtAuthGuard,
    PerfisGuard,
  ],
  exports: [ContaService, IndicacaoService],
})
export class ContaModule {}
