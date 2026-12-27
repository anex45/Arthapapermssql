import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const databaseUrl = process.env['DATABASE_URL']?.trim();
const envSsl = process.env['SQL_SSL']?.trim().toLowerCase();
const sslFromEnv =
  envSsl === 'true' || envSsl === '1'
    ? true
    : envSsl === 'false' || envSsl === '0'
    ? false
    : undefined;

let dbCredentials:
  | { url: string }
  | { host: string; port?: number; user: string; password: string; database: string; ssl: boolean };

if (databaseUrl) {
  dbCredentials = { url: databaseUrl };
} else {
  const sqlHost = process.env['SQL_HOST'];
  const sqlDbName = process.env['SQL_DB_NAME'];
  const user = process.env['SQL_ADMIN_USER'] || process.env['SQL_USER'];
  const password = process.env['SQL_ADMIN_PASSWORD'] || process.env['SQL_PASSWORD'];

  if (!sqlHost) throw new Error('Set DATABASE_URL or SQL_HOST in environment variables.');
  if (!sqlDbName) throw new Error('Set DATABASE_URL or SQL_DB_NAME in environment variables.');
  if (!user) throw new Error('Set DATABASE_URL or SQL_ADMIN_USER in environment variables.');
  if (!password) throw new Error('Set DATABASE_URL or SQL_ADMIN_PASSWORD in environment variables.');

  dbCredentials = {
    host: sqlHost,
    port: process.env['SQL_PORT'] ? Number(process.env['SQL_PORT']) : undefined,
    user,
    password,
    database: sqlDbName,
    ssl: sslFromEnv ?? false,
  };
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials,
  verbose: true,
});
