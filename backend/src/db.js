'use strict';

const { Pool } = require('pg');

const poolConfig = process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL }
  : {
      host: process.env.POSTGRES_HOST || 'db',
      port: Number(process.env.POSTGRES_PORT) || 5432,
      database: process.env.POSTGRES_DB || 'tareas_db',
      user: process.env.POSTGRES_USER || 'tareas_user',
      password: process.env.POSTGRES_PASSWORD || 'tareas_pass',
    };

const pool = new Pool(poolConfig);

const CREATE_TASKS_TABLE = `
  CREATE TABLE IF NOT EXISTS tasks (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )
`;

function wait(delayMs) {
  return new Promise((resolve) => setTimeout(resolve, delayMs));
}

async function initDb({ retries = 10, delayMs = 2000 } = {}) {
  let lastError;

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await pool.query(CREATE_TASKS_TABLE);
      return;
    } catch (error) {
      lastError = error;

      if (attempt < retries) {
        console.warn(
          `No se pudo inicializar PostgreSQL (intento ${attempt}/${retries}). Reintentando...`,
        );
        await wait(delayMs);
      }
    }
  }

  throw lastError;
}

module.exports = {
  pool,
  initDb,
};
