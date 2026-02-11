import type { TrustEvent } from '../types.js';
import { NodeNotFoundError } from '../errors.js';
import { logger } from '../lib/logger.js';
import * as mesh_node from './mesh_node.js';

interface NodeStats {
  tasks_completed: number;
  tasks_failed: number;
  messages_sent: number;
  messages_timed_out: number;
  heartbeats: number;
  last_activity: string;
}

const node_stats: Map<string, NodeStats> = new Map();

const WEIGHTS = {
  task_completion_rate: 0.4,
  message_response_rate: 0.3,
  uptime_factor: 0.3,
};

const DECAY_RATE = 0.995;
const MIN_SCORE = 0.01;
const MAX_SCORE = 1.0;

function get_or_create_stats(node_id: string): NodeStats {
  const existing = node_stats.get(node_id);
  if (existing !== undefined) {
    return existing;
  }

  const stats: NodeStats = {
    tasks_completed: 0,
    tasks_failed: 0,
    messages_sent: 0,
    messages_timed_out: 0,
    heartbeats: 0,
    last_activity: new Date().toISOString(),
  };
  node_stats.set(node_id, stats);
  return stats;
}

export function record_event(event: TrustEvent): number {
  const stats = get_or_create_stats(event.node_id);
  stats.last_activity = event.timestamp;

  switch (event.type) {
    case 'task_completed':
      stats.tasks_completed++;
      break;
    case 'task_failed':
      stats.tasks_failed++;
      break;
    case 'message_sent':
      stats.messages_sent++;
      break;
    case 'message_timeout':
      stats.messages_timed_out++;
      break;
    case 'heartbeat':
      stats.heartbeats++;
      break;
  }

  node_stats.set(event.node_id, stats);
  const new_score = calculate_score(stats);

  try {
    mesh_node.update_trust_score(event.node_id, new_score);
  } catch (err) {
    if (err instanceof NodeNotFoundError) {
      logger.warn({ node_id: event.node_id }, 'Cannot update trust score: node not found');
    }
  }

  return new_score;
}

function calculate_score(stats: NodeStats): number {
  const total_tasks = stats.tasks_completed + stats.tasks_failed;
  const task_rate = total_tasks > 0
    ? stats.tasks_completed / total_tasks
    : 0.5;

  const total_messages = stats.messages_sent + stats.messages_timed_out;
  const message_rate = total_messages > 0
    ? stats.messages_sent / total_messages
    : 0.5;

  const uptime = Math.min(stats.heartbeats / 100, 1.0);

  const raw_score =
    WEIGHTS.task_completion_rate * task_rate +
    WEIGHTS.message_response_rate * message_rate +
    WEIGHTS.uptime_factor * uptime;

  return Math.max(MIN_SCORE, Math.min(MAX_SCORE, raw_score));
}

export function get_score(node_id: string): number {
  const node = mesh_node.get_node(node_id);
  return node.trust_score;
}

export function decay_all_scores(): number {
  let decayed = 0;
  const nodes = mesh_node.discover();

  for (const node of nodes) {
    const stats = node_stats.get(node.id);
    if (stats === undefined) {
      continue;
    }

    const hours_since_activity =
      (Date.now() - new Date(stats.last_activity).getTime()) / (1000 * 60 * 60);

    if (hours_since_activity > 1) {
      const decay_factor = Math.pow(DECAY_RATE, hours_since_activity);
      const new_score = Math.max(MIN_SCORE, node.trust_score * decay_factor);
      mesh_node.update_trust_score(node.id, new_score);
      decayed++;
    }
  }

  if (decayed > 0) {
    logger.info({ decayed }, 'Trust scores decayed');
  }

  return decayed;
}

export function get_stats(node_id: string): NodeStats {
  const stats = node_stats.get(node_id);
  if (stats === undefined) {
    return {
      tasks_completed: 0,
      tasks_failed: 0,
      messages_sent: 0,
      messages_timed_out: 0,
      heartbeats: 0,
      last_activity: new Date().toISOString(),
    };
  }
  return { ...stats };
}
