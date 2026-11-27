import dotenv from 'dotenv';
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

dotenv.config({ path: './src/.env' });

export default defineConfig({
  schema: './src/prisma/schema.prisma',
  migrations: {
    path: './src/prisma/migrations',
  },
  datasource: {
    url: process.env['DATABASE_URL']!,
  },
});
