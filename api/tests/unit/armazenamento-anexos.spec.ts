import sharp from 'sharp';
import {
  ArmazenamentoAnexosService,
  detectarFormato,
  sanitizarNomeArquivo,
} from '../../src/modules/chat/service/armazenamento-anexos.service';

describe('ArmazenamentoAnexosService (Unitário)', () => {
  let service: ArmazenamentoAnexosService;

  beforeEach(() => {
    service = new ArmazenamentoAnexosService();
  });

  describe('Detecção de magic bytes', () => {
    it('detecta JPEG pelos bytes de cabeçalho', () => {
      const buffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
      expect(detectarFormato(buffer)).toBe('jpeg');
    });

    it('detecta PNG pelos bytes de cabeçalho', () => {
      const buffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
      expect(detectarFormato(buffer)).toBe('png');
    });

    it('detecta WebP pelo cabeçalho RIFF....WEBP', () => {
      const buffer = Buffer.from('RIFF1234WEBPVP8 ');
      expect(detectarFormato(buffer)).toBe('webp');
    });

    it('detecta PDF pela assinatura %PDF-', () => {
      const buffer = Buffer.from('%PDF-1.4\n%...\n');
      expect(detectarFormato(buffer)).toBe('pdf');
    });

    it('rejeita arquivos que não coincidem com magic bytes válidos (ex.: texto disfarçado)', () => {
      const buffer = Buffer.from('Este é um arquivo de texto fingindo ser jpg');
      expect(detectarFormato(buffer)).toBeNull();
    });

    it('rejeita buffers menores que a assinatura', () => {
      expect(detectarFormato(Buffer.from([0xff]))).toBeNull();
      expect(detectarFormato(Buffer.from([]))).toBeNull();
    });
  });

  describe('Sanitização de nome de arquivo', () => {
    it('remove quebras de linha e aspas para Content-Disposition seguro', () => {
      const nomeInseguro = 'arquivo\r\n"malicioso"; filename="x.exe';
      const limpo = sanitizarNomeArquivo(nomeInseguro);
      expect(limpo).not.toContain('\r');
      expect(limpo).not.toContain('\n');
      expect(limpo).not.toContain('"');
    });

    it('remove barras e caracteres nulos contra travessia', () => {
      const nomeInseguro = '../../etc/passwd\0.pdf';
      const limpo = sanitizarNomeArquivo(nomeInseguro);
      expect(limpo).not.toContain('/');
      expect(limpo).not.toContain('\\');
      expect(limpo).not.toContain('\0');
    });

    it('retorna nome padrão se a string for vazia', () => {
      expect(sanitizarNomeArquivo('   ')).toBe('anexo');
    });
  });

  describe('Processamento de PDF', () => {
    it('mantém o PDF intacto e sem renderização no servidor', async () => {
      const pdfBuffer = Buffer.from('%PDF-1.4\nconteudo de teste do documento');
      const processado = await service.processarArquivo({
        buffer: pdfBuffer,
        originalname: 'orcamento.pdf',
        size: pdfBuffer.length,
      } as Express.Multer.File);

      expect(processado.tipo).toBe('PDF');
      expect(processado.mimeType).toBe('application/pdf');
      expect(processado.arquivoNome).toMatch(/\.pdf$/);
      expect(processado.miniaturaNome).toBeNull();
      expect(processado.dadosPrincipal).toEqual(pdfBuffer);
      expect(processado.tamanho).toBe(pdfBuffer.length);
      expect(processado.largura).toBeNull();
      expect(processado.altura).toBeNull();
    });

    it('rejeita PDF acima de 10 MB com status 413', async () => {
      const grande = Buffer.alloc(10 * 1024 * 1024 + 1);
      Buffer.from('%PDF-').copy(grande, 0);

      await expect(
        service.processarArquivo({
          buffer: grande,
          originalname: 'pesado.pdf',
          size: grande.length,
        } as Express.Multer.File),
      ).rejects.toMatchObject({ status: 413 });
    });
  });

  describe('Processamento de Imagem', () => {
    it('reprocessa imagem com sharp, removendo EXIF e gerando miniatura WebP', async () => {
      const imgOriginal = await sharp({
        create: {
          width: 2000,
          height: 1200,
          channels: 3,
          background: { r: 255, g: 0, b: 0 },
        },
      })
        .jpeg()
        .toBuffer();

      const processado = await service.processarArquivo({
        buffer: imgOriginal,
        originalname: 'foto.jpg',
        size: imgOriginal.length,
      } as Express.Multer.File);

      expect(processado.tipo).toBe('IMAGEM');
      expect(processado.mimeType).toBe('image/webp');
      expect(processado.arquivoNome).toMatch(/\.webp$/);
      expect(processado.miniaturaNome).toMatch(/\.webp$/);
      expect(processado.largura).toBeLessThanOrEqual(1600);
      expect(processado.largura).toBe(1600);
      expect(processado.altura).toBe(960);

      // Miniatura deve ter largura máx 320 px
      const metaMini = await sharp(processado.dadosMiniatura!).metadata();
      expect(metaMini.width).toBeLessThanOrEqual(320);
      expect(metaMini.format).toBe('webp');

      // Imagem principal não deve conter metadados EXIF
      const metaPrincipal = await sharp(processado.dadosPrincipal).metadata();
      expect(metaPrincipal.exif).toBeUndefined();
      expect(metaPrincipal.format).toBe('webp');
    });

    it('rejeita imagem acima de 8 MB com status 413', async () => {
      const grande = Buffer.alloc(8 * 1024 * 1024 + 1);
      grande[0] = 0xff;
      grande[1] = 0xd8;
      grande[2] = 0xff;

      await expect(
        service.processarArquivo({
          buffer: grande,
          originalname: 'pesada.jpg',
          size: grande.length,
        } as Express.Multer.File),
      ).rejects.toMatchObject({ status: 413 });
    });

    it('rejeita arquivo com extensão de imagem mas conteúdo de texto com 400', async () => {
      const fake = Buffer.from('Não sou jpeg de verdade');
      await expect(
        service.processarArquivo({
          buffer: fake,
          originalname: 'foto.jpg',
          size: fake.length,
        } as Express.Multer.File),
      ).rejects.toMatchObject({ status: 400 });
    });
  });

  describe('Defesa de caminhos e nomes', () => {
    it('rejeita caminhos fora da pasta de uploads (directory traversal)', () => {
      expect(service.nomeValido('../../../etc/passwd')).toBe(false);
      expect(() => service.caminho('../../../etc/passwd')).toThrow();
    });

    it('valida apenas nomes gerados com UUID.webp ou UUID.pdf', () => {
      expect(service.nomeValido('12345678-1234-1234-1234-123456789abc.webp')).toBe(true);
      expect(service.nomeValido('12345678-1234-1234-1234-123456789abc.pdf')).toBe(true);
      expect(service.nomeValido('foto.jpg')).toBe(false);
      expect(service.nomeValido('malicioso.php')).toBe(false);
    });
  });
});
