import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, type JwtSignOptions } from '@nestjs/jwt';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { AuthController } from './controller/auth.controller';
import { TokensRecuperacaoRepository } from './repository/tokens-recuperacao.repository';
import { AuthService } from './service/auth.service';

@Module({
  imports: [
    UsuariosModule,
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: config.get('JWT_EXPIRES_IN', '1d') as JwtSignOptions['expiresIn'] },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, TokensRecuperacaoRepository, JwtAuthGuard],
  exports: [JwtAuthGuard],
})
export class AuthModule {}
