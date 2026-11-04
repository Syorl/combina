import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

// SITE_URL é lido em tempo de execução (no build do Docker ele ainda não existe).
export const dynamic = 'force-dynamic';

/** Só o que é público entra no índice; áreas logadas, BFF e API ficam de fora. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/fornecedores/', '/arquivos/marca/', '/arquivos/portfolio/'],
      disallow: ['/organizador/', '/fornecedor/', '/admin/', '/conta/', '/painel', '/conversas', '/notificacoes', '/eventos/', '/ocorrencias/', '/denuncias', '/suporte', '/bff/', '/api/', '/arquivos/perfil/', '/auth/redefinir-senha', '/localizacao'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
