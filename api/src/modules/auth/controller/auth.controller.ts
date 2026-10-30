import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { LIMITE_SENSIVEL } from '../../../config/throttle';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { AlterarSenhaDto } from '../dto/alterar-senha.dto';
import { CadastroDto } from '../dto/cadastro.dto';
import { LoginDto } from '../dto/login.dto';
import { RecuperarSenhaDto } from '../dto/recuperar-senha.dto';
import { RedefinirSenhaDto } from '../dto/redefinir-senha.dto';
import { AuthService, type Sessao, type UsuarioPublico } from '../service/auth.service';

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

  /** Troca de senha com a sessão ativa: derruba os outros tokens e devolve uma sessão nova para quem trocou. */
  @Post('alterar-senha')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @Throttle(LIMITE_SENSIVEL)
  alterarSenha(@Req() request: RequestAutenticada, @Body() dto: AlterarSenhaDto): Promise<Sessao> {
    return this.auth.alterarSenha(request.usuario.id, dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() request: RequestAutenticada): Promise<UsuarioPublico> {
    return this.auth.perfil(request.usuario.id);
  }
}
