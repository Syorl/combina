import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PaginacaoDto, RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import {
  JwtAuthGuard,
  type RequestAutenticada,
} from '../../../shared/guards/jwt-auth.guard';
import { CriarDenunciaDto } from '../dto/criar-denuncia.dto';
import {
  DenunciaCriadaProjetada,
  MinhaDenunciaProjetada,
} from '../repository/denuncias.repository';
import { DenunciasService } from '../service/denuncias.service';

@Controller('denuncias')
@UseGuards(JwtAuthGuard)
export class DenunciasController {
  constructor(private readonly denunciasService: DenunciasService) {}

  @Post()
  criar(
    @Req() req: RequestAutenticada,
    @Body() dto: CriarDenunciaDto,
  ): Promise<DenunciaCriadaProjetada> {
    return this.denunciasService.criar(req.usuario.id, dto);
  }

  @Get('minhas')
  listarMinhas(
    @Req() req: RequestAutenticada,
    @Query() paginacao: PaginacaoDto,
  ): Promise<RespostaPaginada<MinhaDenunciaProjetada>> {
    return this.denunciasService.listarMinhas(req.usuario.id, paginacao);
  }
}
