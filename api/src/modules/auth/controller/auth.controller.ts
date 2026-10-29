import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { CadastroDto } from '../dto/cadastro.dto';
import { LoginDto } from '../dto/login.dto';
import { RecuperarSenhaDto } from '../dto/recuperar-senha.dto';
import { RedefinirSenhaDto } from '../dto/redefinir-senha.dto';
import { AuthService, type Sessao, type UsuarioPublico } from '../service/auth.service';

// Limite mais apertado nas rotas que aceitam senha ou disparam e-mail.
const LIMITE_SENSIVEL = { default: { limit: 5, ttl: 60_000 } };

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('cadastro')
  @Throttle(LIMITE_SENSIVEL)
  cadastrar(@Body() dto: CadastroDto): Promise<Sessao> {
    return this.auth.cadastrar(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle(LIMITE_SENSIVEL)
  login(@Body() dto: LoginDto): Promise<Sessao> {
    return this.auth.login(dto);
  }

  @Post('recuperar-senha')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle(LIMITE_SENSIVEL)
  async recuperarSenha(@Body() dto: RecuperarSenhaDto): Promise<{ mensagem: string }> {
    await this.auth.solicitarRecuperacao(dto.email);
    return { mensagem: 'Se o e-mail estiver cadastrado, enviaremos um link para redefinir a senha.' };
  }

  @Post('redefinir-senha')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle(LIMITE_SENSIVEL)
  redefinirSenha(@Body() dto: RedefinirSenhaDto): Promise<void> {
    return this.auth.redefinirSenha(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() request: RequestAutenticada): Promise<UsuarioPublico> {
    return this.auth.perfil(request.usuario.id);
  }
}
