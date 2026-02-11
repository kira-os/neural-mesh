import { v4 as uuid_v4 } from 'uuid';
import type { SharedMemoryEntry } from '../types.js';
import { MemoryNotFoundError, DatabaseError } from '../errors.js';
import { query } from '../lib/database.js';
import { logger } from '../lib/logger.js';

export interface StoreParams {
  author: string;
  content: string;
  embedding: number[];
  tags: string[];
  importance?: number;
}

interface MemoryRow {
  id: string;
  author: string;
  content: string;
  embedding: string;
  importance: number;
  tags: string[];
  created_at: Date;
}

export async function store(params: StoreParams): Promise<SharedMemoryEntry> {
  const id = uuid_v4();
  const importance = params.importance !== undefined ? params.importance : 0.5;

  const embedding_str = `[${params.embedding.join(',')}]`;

  const result = await query<MemoryRow>(
    `INSERT INTO shared_memories (id, author, content, embedding, importance, tags)
     VALUES ($1, $2, $3, $4::vector, $5, $6)
     RETURNING id, author, content, embedding::text, importance, tags, created_at`,
    [id, params.author, params.content, embedding_str, importance, params.tags],
  );

  const row = result.rows[0];
  if (row === undefined) {
    throw new DatabaseError('store_memory', 'No row returned from insert');
  }

  logger.debug({ memory_id: id, author: params.author }, 'Memory stored');

  return {
    id: row.id,
    author: row.author,
    content: row.content,
    embedding: params.embedding,
    importance: row.importance,
    tags: row.tags,
    created_at: row.created_at.toISOString(),
  };
}

export async function recall(id: string): Promise<SharedMemoryEntry> {
  const result = await query<MemoryRow>(
    `SELECT id, author, content, embedding::text, importance, tags, created_at
     FROM shared_memories WHERE id = $1`,
    [id],
  );

  const row = result.rows[0];
  if (row === undefined) {
    throw new MemoryNotFoundError(id);
  }

  return row_to_entry(row);
}

export interface SearchParams {
  query_embedding: number[];
  limit: number;
  threshold: number;
}

export interface SearchResult {
  entry: SharedMemoryEntry;
  similarity: number;
}

export async function search(params: SearchParams): Promise<SearchResult[]> {
  const embedding_str = `[${params.query_embedding.join(',')}]`;

  const result = await query<MemoryRow & { similarity: number }>(
    `SELECT id, author, content, embedding::text, importance, tags, created_at,
            1 - (embedding <=> $1::vector) AS similarity
     FROM shared_memories
     WHERE 1 - (embedding <=> $1::vector) > $2
     ORDER BY similarity DESC
     LIMIT $3`,
    [embedding_str, params.threshold, params.limit],
  );

  return result.rows.map((row) => ({
    entry: row_to_entry(row),
    similarity: row.similarity,
  }));
}

export async function decay_importance(factor: number): Promise<number> {
  const result = await query(
    `UPDATE shared_memories SET importance = importance * $1 WHERE importance > 0.01`,
    [factor],
  );

  const affected = result.rowCount !== null ? result.rowCount : 0;
  logger.info({ factor, affected }, 'Importance decay applied');
  return affected;
}

function parse_embedding(embedding_str: string): number[] {
  const cleaned = embedding_str.replace('[', '').replace(']', '');
  return cleaned.split(',').map(Number);
}

function row_to_entry(row: MemoryRow): SharedMemoryEntry {
  return {
    id: row.id,
    author: row.author,
    content: row.content,
    embedding: parse_embedding(row.embedding),
    importance: row.importance,
    tags: row.tags,
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}
