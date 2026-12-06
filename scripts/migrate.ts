import { readFile } from 'node:fs/promises';
import pg from 'pg';

const databaseUrl = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
if (!databaseUrl) {
  console.log('Saved runs need DATABASE_URL or POSTGRES_URL. Skipping the schema migration.');
} else {
  const client = new pg.Client({ connectionString: databaseUrl, connectionTimeoutMillis: 8_000 });
  try {
    await client.connect();
    await client.query(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
    console.log('Practice history schema is ready.');
  } finally {
    await client.end();
  }
}
