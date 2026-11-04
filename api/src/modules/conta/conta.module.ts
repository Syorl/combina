import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { ArquivosPerfilController } from './controller/arquivos-perfil.controller';
import { ArquivosMarcaController, MarcaFornecedorController } from './controller/marca-fornecedor.controller';
import { ContaController } from './controller/conta.controller';
import { FotoPerfilService } from './service/foto-perfil.service';
import { MarcaFornecedorService } from './service/marca-fornecedor.service';
import { ContaService } from './service/conta.service';

@Module({
  imports: [AuditoriaModule],
  controllers: [ContaController, ArquivosPerfilController, MarcaFornecedorController, ArquivosMarcaController],
  providers: [ContaService, FotoPerfilService, MarcaFornecedorService, JwtAuthGuard, PerfisGuard],
  exports: [ContaService],
})
export class ContaModule {}
