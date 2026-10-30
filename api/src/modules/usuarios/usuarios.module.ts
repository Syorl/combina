import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { AdminUsuariosController } from './controller/admin-usuarios.controller';
import { UsuariosRepository } from './repository/usuarios.repository';
import { AdminUsuariosService } from './service/admin-usuarios.service';

@Module({
  controllers: [AdminUsuariosController],
  providers: [UsuariosRepository, AdminUsuariosService, PerfisGuard, JwtAuthGuard],
  exports: [UsuariosRepository],
})
export class UsuariosModule {}
