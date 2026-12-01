import type { Page } from '@playwright/test';

export interface ProblemaUsabilidade {
  telaId: string;
  telaNome: string;
  caminho: string;
  perfil: string;
  problema: string;
  heuristica: string;
  gravidade: 1 | 2 | 3 | 4;
  sugestao: string;
  printRef: string;
}

export interface AnaliseElemento {
  alvosPequenos: Array<{
    tag: string;
    texto: string;
    largura: number;
    altura: number;
  }>;
  temVoltarOuMigalha: boolean;
  temControleNativoBruto: boolean;
  textosSuspeitos: string[];
}

export async function analisarPagina(page: Page): Promise<AnaliseElemento> {
  return await page.evaluate(() => {
    // 1. Alvos menores que 44x44
    const interativos = Array.from(
      document.querySelectorAll<HTMLElement>(
        'button, a, input:not([type="hidden"]), select, textarea, [role="button"], [role="link"], [role="tab"]',
      ),
    );

    const alvosPequenos: Array<{
      tag: string;
      texto: string;
      largura: number;
      altura: number;
    }> = [];

    for (const el of interativos) {
      // Ignora elementos ocultos
      const style = window.getComputedStyle(el);
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        style.opacity === '0' ||
        el.getAttribute('aria-hidden') === 'true'
      ) {
        continue;
      }

      const rect = el.getBoundingClientRect();
      // Considera apenas elementos renderizados com tamanho positivo
      if (rect.width > 0 && rect.height > 0) {
        if (rect.width < 44 || rect.height < 44) {
          const texto = (
            el.innerText ||
            el.getAttribute('aria-label') ||
            el.getAttribute('title') ||
            el.getAttribute('placeholder') ||
            ''
          )
            .trim()
            .slice(0, 40);

          alvosPequenos.push({
            tag: el.tagName.toLowerCase(),
            texto: texto || '(sem rótulo)',
            largura: Math.round(rect.width),
            altura: Math.round(rect.height),
          });
        }
      }
    }

    // 2. Becos sem saída: verifica se há migalhas ou botão de voltar
    const temMigalhas = !!document.querySelector(
      'nav[aria-label="Você está em"], nav[aria-label="Navegação estrutural"], [data-migalhas]',
    );
    const temBotaoVoltar = !!Array.from(document.querySelectorAll('a, button')).some((el) => {
      const t = (el.textContent || el.getAttribute('aria-label') || '').toLowerCase();
      return t.includes('voltar') || t.includes('anterior') || t.includes('fechar');
    });

    // 3. Controles nativos não estilizados
    const selectsNativos = Array.from(document.querySelectorAll('select'));
    const temSelectNativoBruto = selectsNativos.some(
      (s) => !s.className.includes('combina') && !s.className.includes('border'),
    );

    // 4. Textos com termos de sistema
    const htmlCompleto = document.body.innerText;
    const regexJargao = /\b(UUID|solicitacaoId|eventoId|Internal Server Error|null|undefined)\b/g;
    const matches = htmlCompleto.match(regexJargao) || [];

    return {
      alvosPequenos: alvosPequenos.slice(0, 10), // limita aos 10 primeiros por tela
      temVoltarOuMigalha: temMigalhas || temBotaoVoltar,
      temControleNativoBruto: temSelectNativoBruto,
      textosSuspeitos: Array.from(new Set(matches)),
    };
  });
}
