import { Body, Controller, Get, Headers, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { LIMITE_SENSIVEL } from '../../../config/throttle';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { AlterarSenhaDto } from '../dto/alterar-senha.dto';
import { CadastroDto } from '../dto/cadastro.dto';
import { ConfirmarEmailDto, TrocarEmailDto } from '../dto/trocar-email.dto';
import { LoginDto } from '../dto/login.dto';
import { RecuperarSenhaDto } from '../dto/recuperar-senha.dto';
import { RedefinirSenhaDto } from '../dto/redefinir-senha.dto';
import { AuthService, type Sessao, type UsuarioPublico } from '../service/auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('cadastro')
  @Throttle(LIMITE_SENSIVEL)
  cadastrar(@Body() dto: CadastroDto, @Headers('user-agent') userAgent?: string): Promise<Sessao> {
    return this.auth.cadastrar(dto, { userAgent });
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle(LIMITE_SENSIVEL)
  login(@Body() dto: LoginDto, @Headers('user-agent') userAgent?: string): Promise<Sessao> {
    return this.auth.login(dto, { userAgent });
  }

  @Post('recuperar-senha')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle(LIMITE_SENSIVEL)
  async recuperarSenha(@Body() dto: RecuperarSenhaDto): Promise<{ mensagem: string }> {
    await this.auth.solicitarRecuperacao(dto.email);
    return { mensagem: 'Se existir uma conta com esse e-mail, você vai receber o link em alguns minutos. Confira também a caixa de spam.' };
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
  alterarSenha(@Req() request: RequestAutenticada, @Body() dto: AlterarSenhaDto, @Headers('user-agent') userAgent?: string): Promise<Sessao> {
    return this.auth.alterarSenha(request.usuario.id, dto, { userAgent });
  }

  /** Pede a troca de e-mail: manda o link para o e-mail novo (o atual segue valendo até confirmar). Resposta igual exista ou não a conta. */
  @Post('trocar-email')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(JwtAuthGuard)
  @Throttle(LIMITE_SENSIVEL)
  async trocarEmail(@Req() request: RequestAutenticada, @Body() dto: TrocarEmailDto): Promise<{ mensagem: string }> {
    await this.auth.solicitarTrocaEmail(request.usuario.id, dto.novoEmail, dto.senha);
    return { mensagem: 'Enviamos um link de confirmação para o novo e-mail. Ele vale por 1 hora.' };
  }

  /** Confirma o link do e-mail novo (precisa estar logado na conta que pediu). Devolve uma sessão nova: as outras caem. */
  @Post('confirmar-email')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @Throttle(LIMITE_SENSIVEL)
  confirmarEmail(@Req() request: RequestAutenticada, @Body() dto: ConfirmarEmailDto, @Headers('user-agent') userAgent?: string): Promise<Sessao> {
    return this.auth.confirmarTrocaEmail(request.usuario.id, dto.token, { userAgent });
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() request: RequestAutenticada): Promise<UsuarioPublico> {
    return this.auth.perfil(request.usuario.id);
  }
}
