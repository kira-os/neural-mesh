import { Router } from 'express';
import { z } from 'zod';
import * as mesh_node from '../services/mesh_node.js';
import { MeshError } from '../errors.js';

export const mesh_router = Router();

const join_schema = z.object({
  name: z.string().min(1).max(128),
  capabilities: z.array(z.string()).default([]),
});

const heartbeat_schema = z.object({
  node_id: z.string().uuid(),
});

mesh_router.post('/api/mesh/join', (req, res, next) => {
  try {
    const body = join_schema.parse(req.body);
    const node = mesh_node.join(body);
    res.status(201).json(node);
  } catch (err) {
    next(err);
  }
});

mesh_router.post('/api/mesh/leave/:node_id', (req, res, next) => {
  try {
    const node_id = req.params['node_id'];
    if (node_id === undefined) {
      throw new MeshError('Missing node_id parameter', 400);
    }
    mesh_node.leave(node_id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

mesh_router.get('/api/mesh/peers', (_req, res) => {
  const peers = mesh_node.discover();
  res.json({ peers, count: peers.length });
});

mesh_router.get('/api/mesh/peers/:node_id', (req, res, next) => {
  try {
    const node_id = req.params['node_id'];
    if (node_id === undefined) {
      throw new MeshError('Missing node_id parameter', 400);
    }
    const node = mesh_node.get_node(node_id);
    res.json(node);
  } catch (err) {
    next(err);
  }
});

mesh_router.post('/api/mesh/heartbeat', (req, res, next) => {
  try {
    const body = heartbeat_schema.parse(req.body);
    const node = mesh_node.heartbeat(body.node_id);
    res.json(node);
  } catch (err) {
    next(err);
  }
});

mesh_router.get('/api/mesh/status', (_req, res) => {
  const peers = mesh_node.discover();
  res.json({
    total_nodes: peers.length,
    nodes: peers.map((n) => ({
      id: n.id,
      name: n.name,
      trust_score: n.trust_score,
      last_seen: n.last_seen,
    })),
  });
});
