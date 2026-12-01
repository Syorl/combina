import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Em provedores com pooler (ex.: Neon), use DIRECT_URL (sem pooler) para migrations.
    // `prisma generate` não precisa de banco, então a URL pode faltar no build da imagem.
    url: process.env.DIRECT_URL || process.env.DATABASE_URL || '',
  },
});
