import { ConfigService } from '@nestjs/config';
import { EmailsService, MODELOS_VALIDOS } from '../../src/modules/emails/service/emails.service';
import { MailService } from '../../src/shared/mail/mail.service';
import { escaparHtml, montarLinkSeguro } from '../../src/modules/emails/util/escape.util';
import { DADOS_EXEMPLO_MODELOS } from '../../src/modules/emails/modelos/dados-exemplo';

describe('Modelos de E-mail (Unitários)', () => {
  let emailsService: EmailsService;
  let configService: ConfigService;
  let mailService: MailService;
  const siteUrl = 'http://localhost:3000';

  beforeEach(() => {
    configService = new ConfigService({
      SITE_URL: siteUrl,
      EMAIL_MODO: 'simulado',
    });
    mailService = new MailService(configService);
    emailsService = new EmailsService(configService, mailService);
  });

  describe('Utilitários: Escape de HTML e Links Seguros', () => {
    it('escapa caracteres especiais de HTML rigorosamente', () => {
      const entradaMaliciosa = '<script>alert("xss")</script> & \'malicioso\' > <';
      const escapado = escaparHtml(entradaMaliciosa);

      expect(escapado).not.toContain('<script>');
      expect(escapado).toContain('&lt;script&gt;');
      expect(escapado).toContain('&quot;xss&quot;');
      expect(escapado).toContain('&#39;malicioso&#39;');
      expect(escapado).toContain('&amp;');
      expect(escapado).toContain('&gt;');
      expect(escapado).toContain('&lt;');
    });

    it('trata valores nulos, indefinidos ou números com segurança', () => {
      expect(escaparHtml(null)).toBe('');
      expect(escaparHtml(undefined)).toBe('');
      expect(escaparHtml(12345)).toBe('12345');
    });

    it('monta links relativos estritamente a partir do SITE_URL', () => {
      expect(montarLinkSeguro('/eventos/123', siteUrl)).toBe('http://localhost:3000/eventos/123');
      expect(montarLinkSeguro('eventos/123', siteUrl)).toBe('http://localhost:3000/eventos/123');
      // Mantém se já pertencer ao mesmo domínio
      expect(montarLinkSeguro('http://localhost:3000/painel', siteUrl)).toBe('http://localhost:3000/painel');
      // Neutraliza URLs externas maliciosas redirecionando para a base interna do site
      expect(montarLinkSeguro('https://phishing.com/golpe', siteUrl)).toBe('http://localhost:3000/golpe');
    });
  });

  describe('Cada um dos 12 modelos de e-mail requeridos', () => {
    it('possui dados de exemplo definidos para todos os 12 modelos', () => {
      expect(MODELOS_VALIDOS.length).toBe(13);
      for (const modelo of MODELOS_VALIDOS) {
        expect(DADOS_EXEMPLO_MODELOS[modelo]).toBeDefined();
      }
    });

    MODELOS_VALIDOS.forEach((modelo) => {
      describe(`Modelo: ${modelo}`, () => {
        it('renderiza com sucesso contendo assunto, HTML e versão texto', () => {
          const dados = DADOS_EXEMPLO_MODELOS[modelo];
          const renderizado = emailsService.renderizarModelo(modelo, dados);

          expect(renderizado.assunto).toBeDefined();
          expect(typeof renderizado.assunto).toBe('string');
          expect(renderizado.assunto.trim().length).toBeGreaterThan(0);

          expect(renderizado.html).toBeDefined();
          expect(renderizado.html).toContain('<!DOCTYPE html');
          expect(renderizado.html).toContain('Combina');
          expect(renderizado.html).toContain('#d9381e'); // Cor primária do Combina
          expect(renderizado.html).toContain(`${siteUrl}/icones/icone-192.png`); // Logo servido pelo app

          expect(renderizado.texto).toBeDefined();
          expect(renderizado.texto).toContain('Combina');
          expect(renderizado.texto).toContain('/conta/notificacoes'); // Link de preferências de notificação
        });

        it('escapa injeções de HTML nos dados de usuário', () => {
          const ataqueXSS = '<img src=x onerror="alert(\'ataque\')"><b>Perigo</b>';
          const dadosComAtaque: Record<string, any> = {
            ...DADOS_EXEMPLO_MODELOS[modelo],
            nome: ataqueXSS,
            destinatarioNome: ataqueXSS,
            organizadorNome: ataqueXSS,
            fornecedorNome: ataqueXSS,
            eventoNome: ataqueXSS,
            titulo: ataqueXSS,
            mensagem: ataqueXSS,
            recibo: ataqueXSS,
          };

          if (modelo === 'nova-mensagem') {
            dadosComAtaque.mensagens = [
              { autorNome: ataqueXSS, texto: ataqueXSS },
            ];
          }

          const renderizado = emailsService.renderizarModelo(modelo, dadosComAtaque);

          expect(renderizado.html).not.toContain('<img src=x');
          expect(renderizado.html).not.toContain('<b>Perigo</b>');
          expect(renderizado.html).toContain('&lt;img src=x');
          expect(renderizado.html).toContain('&lt;b&gt;Perigo&lt;/b&gt;');
        });

        it('contém rodapé com motivo de recebimento e link para gerenciar preferências', () => {
          const dados = DADOS_EXEMPLO_MODELOS[modelo];
          const renderizado = emailsService.renderizarModelo(modelo, dados);

          // Verifica no HTML
          expect(renderizado.html).toContain('/conta/notificacoes');
          expect(renderizado.html).toMatch(/Você recebeu este e-mail|Você recebeu este comunicado/);

          // Verifica na versão em texto
          expect(renderizado.texto).toContain('/conta/notificacoes');
          expect(renderizado.texto).toMatch(/Você recebeu este e-mail|Você recebeu este comunicado/);
        });

        it('não utiliza imagens externas além do logo servido pelo app', () => {
          const dados = DADOS_EXEMPLO_MODELOS[modelo];
          const renderizado = emailsService.renderizarModelo(modelo, dados);

          const matchesImagens = renderizado.html.match(/<img[^>]+src=["']([^"']+)["']/g) || [];
          for (const tagImg of matchesImagens) {
            expect(tagImg).toContain(`${siteUrl}/icones/icone-192.png`);
          }
        });
      });
    });
  });

  describe('EmailsService: Lógica e envio', () => {
    it('normaliza nomes em camelCase para kebab-case', () => {
      const renderizado1 = emailsService.renderizarModelo('boasVindas', DADOS_EXEMPLO_MODELOS['boas-vindas']);
      const renderizado2 = emailsService.renderizarModelo('boas-vindas', DADOS_EXEMPLO_MODELOS['boas-vindas']);
      expect(renderizado1.assunto).toBe(renderizado2.assunto);
    });

    it('rejeita modelo desconhecido com erro informativo', () => {
      expect(() => emailsService.renderizarModelo('modeloInexistente', {})).toThrow(
        /Modelo de e-mail 'modeloInexistente' não reconhecido/,
      );
    });

    it('dispara o envio completo com HTML e texto pelo MailService', async () => {
      const spyEnviar = jest.spyOn(mailService, 'enviar').mockResolvedValue();

      await emailsService.enviarEmailModelo('usuario@exemplo.com', 'boas-vindas', {
        nome: 'Maria Teste',
      });

      expect(spyEnviar).toHaveBeenCalledWith(
        expect.objectContaining({
          para: 'usuario@exemplo.com',
          assunto: 'Bem-vindo(a) ao Combina!',
          texto: expect.stringContaining('Maria Teste'),
          html: expect.stringContaining('Maria Teste'),
        }),
      );
    });
  });
});
