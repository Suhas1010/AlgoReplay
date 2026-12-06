import express from 'express';
import { fileURLToPath } from 'node:url';
import { createApp } from './create-app.js';
import { postgresRunStore } from './database.js';

const databaseUrl = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
const app = createApp({
  store: databaseUrl ? postgresRunStore(databaseUrl) : undefined,
  assets: express.static(fileURLToPath(new URL('../public/assets', import.meta.url))),
});

export default app;
