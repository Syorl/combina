import { Module } from '@nestjs/common';
import { UsuariosRepository } from './repository/usuarios.repository';

@Module({
  providers: [UsuariosRepository],
  exports: [UsuariosRepository],
})
export class UsuariosModule {}
