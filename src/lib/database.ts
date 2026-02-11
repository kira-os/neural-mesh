import pg from 'pg';
import { config } from '../config.js';
import { logger } from './logger.js';
import { DatabaseError } from '../errors.js';

const pool = new pg.Pool({
  connectionString: config.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  logger.error({ err }, 'Unexpected pool error');
});

export async function query<T extends pg.QueryResultRow>(
  text: string,
  params?: unknown[],
): Promise<pg.QueryResult<T>> {
  const start = Date.now();
  try {
    const result = await pool.query<T>(text, params);
    const duration = Date.now() - start;
    logger.debug({ text: text.slice(0, 80), duration, rows: result.rowCount }, 'query');
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    throw new DatabaseError('query', message);
  }
}

export async function initialize_database(): Promise<void> {
  await query(`CREATE EXTENSION IF NOT EXISTS vector`);
  await query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

  await query(`
    CREATE TABLE IF NOT EXISTS shared_memories (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      author TEXT NOT NULL,
      content TEXT NOT NULL,
      embedding vector(1536),
      importance REAL NOT NULL DEFAULT 0.5,
      tags TEXT[] NOT NULL DEFAULT '{}',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS mesh_tasks (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      creator TEXT NOT NULL,
      assignee TEXT,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      result JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      completed_at TIMESTAMPTZ
    )
  `);

  await query(`
    CREATE INDEX IF NOT EXISTS idx_shared_memories_embedding
    ON shared_memories USING ivfflat (embedding vector_cosine_ops)
    WITH (lists = 100)
  `);

  await query(`
    CREATE INDEX IF NOT EXISTS idx_mesh_tasks_status
    ON mesh_tasks (status)
  `);

  logger.info('Database initialized');
}

export async function shutdown_database(): Promise<void> {
  await pool.end();
  logger.info('Database pool closed');
}
