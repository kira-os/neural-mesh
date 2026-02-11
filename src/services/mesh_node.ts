import { v4 as uuid_v4 } from 'uuid';
import type { MeshNode } from '../types.js';
import { NodeNotFoundError, NodeAlreadyExistsError } from '../errors.js';
import { logger } from '../lib/logger.js';

const nodes: Map<string, MeshNode> = new Map();

export interface JoinParams {
  name: string;
  capabilities: string[];
}

export function join(params: JoinParams): MeshNode {
  const existing = Array.from(nodes.values()).find((n) => n.name === params.name);
  if (existing !== undefined) {
    throw new NodeAlreadyExistsError(existing.id);
  }

  const now = new Date().toISOString();
  const node: MeshNode = {
    id: uuid_v4(),
    name: params.name,
    capabilities: params.capabilities,
    trust_score: 0.5,
    connected_at: now,
    last_seen: now,
  };

  nodes.set(node.id, node);
  logger.info({ node_id: node.id, name: node.name }, 'Node joined mesh');
  return node;
}

export function leave(node_id: string): void {
  const node = nodes.get(node_id);
  if (node === undefined) {
    throw new NodeNotFoundError(node_id);
  }

  nodes.delete(node_id);
  logger.info({ node_id, name: node.name }, 'Node left mesh');
}

export function discover(): MeshNode[] {
  return Array.from(nodes.values());
}

export function get_node(node_id: string): MeshNode {
  const node = nodes.get(node_id);
  if (node === undefined) {
    throw new NodeNotFoundError(node_id);
  }
  return node;
}

export function heartbeat(node_id: string): MeshNode {
  const node = nodes.get(node_id);
  if (node === undefined) {
    throw new NodeNotFoundError(node_id);
  }

  const updated: MeshNode = {
    ...node,
    last_seen: new Date().toISOString(),
  };
  nodes.set(node_id, updated);
  return updated;
}

export function update_trust_score(node_id: string, score: number): MeshNode {
  const node = nodes.get(node_id);
  if (node === undefined) {
    throw new NodeNotFoundError(node_id);
  }

  const clamped = Math.max(0, Math.min(1, score));
  const updated: MeshNode = { ...node, trust_score: clamped };
  nodes.set(node_id, updated);
  return updated;
}

export function get_node_count(): number {
  return nodes.size;
}

export function clear_all(): void {
  nodes.clear();
}
