import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { LoginDemoDto } from '../dto/login-demo.dto';
import { SolicitarTokenDemoDto } from '../dto/solicitar-token-demo.dto';
import { CONTAS_DEMO, DemoService } from '../service/demo.service';

@Controller('dev/demo')
export class DemoController {
  constructor(private readonly demoService: DemoService) {}

  @Get('status')
  obterStatus(): {
    habilitado: boolean;
    contas: Array<{
      papel: string;
      nome: string;
      email: string;
      perfil: string;
    }>;
  } {
    this.demoService.exigirDemoHabilitada();

    return {
      habilitado: true,
      contas: [
        {
          papel: 'organizador',
          nome: CONTAS_DEMO.organizador.nome,
          email: CONTAS_DEMO.organizador.email,
          perfil: CONTAS_DEMO.organizador.perfil,
        },
        {
          papel: 'fornecedor',
          nome: CONTAS_DEMO.fornecedor.nome,
          email: CONTAS_DEMO.fornecedor.email,
          perfil: CONTAS_DEMO.fornecedor.perfil,
        },
        {
          papel: 'admin',
          nome: CONTAS_DEMO.admin.nome,
          email: CONTAS_DEMO.admin.email,
          perfil: CONTAS_DEMO.admin.perfil,
        },
      ],
    };
  }

  @Post('cenario')
  @HttpCode(HttpStatus.OK)
  async montarCenario(): Promise<{
    ok: boolean;
    mensagem: string;
    cenario: unknown;
  }> {
    return this.demoService.montarCenario();
  }

  @Post('token')
  @HttpCode(HttpStatus.OK)
  async solicitarToken(@Body() dto: SolicitarTokenDemoDto): Promise<{
    token: string;
    expiraEmSegundos: number;
    papel: string;
    usuario: {
      id: string;
      nome: string;
      email: string;
      perfil: string;
    };
  }> {
    return this.demoService.solicitarToken(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDemoDto): Promise<{
    accessToken: string;
    usuario: {
      id: string;
      nome: string;
      email: string;
      perfil: string;
      fotoUrl?: string;
    };
  }> {
    return this.demoService.loginComToken(dto);
  }
}
