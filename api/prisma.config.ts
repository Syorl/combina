import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // `prisma generate` não precisa de banco, então a URL pode faltar no build da imagem.
    url: process.env.DATABASE_URL ?? '',
  },
});
