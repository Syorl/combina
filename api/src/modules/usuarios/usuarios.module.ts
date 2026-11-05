import { Module, forwardRef } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { AdminGestaoModule } from '../admin/admin.module';
import { AdminUsuariosController } from './controller/admin-usuarios.controller';
import { UsuariosRepository } from './repository/usuarios.repository';
import { AdminUsuariosService } from './service/admin-usuarios.service';

@Module({
  imports: [forwardRef(() => AdminGestaoModule)],
  controllers: [AdminUsuariosController],
  providers: [UsuariosRepository, AdminUsuariosService, PerfisGuard, JwtAuthGuard],
  exports: [UsuariosRepository],
})
export class UsuariosModule {}
