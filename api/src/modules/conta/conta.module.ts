import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { ArquivosPerfilController } from './controller/arquivos-perfil.controller';
import { ContaController } from './controller/conta.controller';
import { FotoPerfilService } from './service/foto-perfil.service';
import { ContaService } from './service/conta.service';

@Module({
  imports: [AuditoriaModule],
  controllers: [ContaController, ArquivosPerfilController],
  providers: [ContaService, FotoPerfilService, JwtAuthGuard],
  exports: [ContaService],
})
export class ContaModule {}
