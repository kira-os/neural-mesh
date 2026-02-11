import { Router } from 'express';
import { z } from 'zod';
import * as shared_memory from '../services/shared_memory.js';
import { MeshError } from '../errors.js';

export const memory_router = Router();

const store_schema = z.object({
  author: z.string().min(1),
  content: z.string().min(1),
  embedding: z.array(z.number()).length(1536),
  tags: z.array(z.string()).default([]),
  importance: z.number().min(0).max(1).optional(),
});

const search_schema = z.object({
  query_embedding: z.array(z.number()).length(1536),
  limit: z.number().int().min(1).max(100).default(10),
  threshold: z.number().min(0).max(1).default(0.7),
});

memory_router.post('/api/memory/store', async (req, res, next) => {
  try {
    const body = store_schema.parse(req.body);
    const entry = await shared_memory.store(body);
    res.status(201).json(entry);
  } catch (err) {
    next(err);
  }
});

memory_router.get('/api/memory/:id', async (req, res, next) => {
  try {
    const id = req.params['id'];
    if (id === undefined) {
      throw new MeshError('Missing id parameter', 400);
    }
    const entry = await shared_memory.recall(id);
    res.json(entry);
  } catch (err) {
    next(err);
  }
});

memory_router.post('/api/memory/search', async (req, res, next) => {
  try {
    const body = search_schema.parse(req.body);
    const results = await shared_memory.search(body);
    res.json({ results, count: results.length });
  } catch (err) {
    next(err);
  }
});
