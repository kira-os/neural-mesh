import { Router } from 'express';
import * as mesh_node from '../services/mesh_node.js';

export const health_router = Router();

health_router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'neural-mesh',
    connected_nodes: mesh_node.get_node_count(),
    timestamp: new Date().toISOString(),
  });
});
