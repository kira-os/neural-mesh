import { v4 as uuid_v4 } from 'uuid';
import type { MeshMessage, TopicSubscription, MessageType } from '../types.js';
import { MessageValidationError, NodeNotFoundError } from '../errors.js';
import { logger } from '../lib/logger.js';
import * as mesh_node from './mesh_node.js';

const message_queues: Map<string, MeshMessage[]> = new Map();
const subscriptions: TopicSubscription[] = [];

const DEFAULT_TTL_MS = 60_000;

export interface SendParams {
  from: string;
  to: string;
  type: MessageType;
  topic: string;
  payload: Record<string, unknown>;
  ttl?: number;
}

export function send_message(params: SendParams): MeshMessage {
  mesh_node.get_node(params.from);

  if (params.to !== '*') {
    mesh_node.get_node(params.to);
  }

  const message: MeshMessage = {
    id: uuid_v4(),
    from: params.from,
    to: params.to,
    type: params.type,
    topic: params.topic,
    payload: params.payload,
    timestamp: new Date().toISOString(),
    ttl: params.ttl !== undefined ? params.ttl : DEFAULT_TTL_MS,
  };

  if (params.to === '*') {
    const all_nodes = mesh_node.discover();
    for (const node of all_nodes) {
      if (node.id !== params.from) {
        enqueue_message(node.id, message);
      }
    }
  } else {
    enqueue_message(params.to, message);
  }

  const topic_subs = subscriptions.filter(
    (sub) => sub.topic === params.topic && sub.node_id !== params.from,
  );
  for (const sub of topic_subs) {
    try {
      sub.callback(message);
    } catch (err) {
      const error_msg = err instanceof Error ? err.message : 'Unknown callback error';
      logger.warn({ topic: sub.topic, node_id: sub.node_id, error: error_msg }, 'Subscription callback failed');
    }
  }

  logger.debug({ message_id: message.id, from: params.from, to: params.to, topic: params.topic }, 'Message sent');
  return message;
}

function enqueue_message(node_id: string, message: MeshMessage): void {
  const queue = message_queues.get(node_id);
  if (queue === undefined) {
    message_queues.set(node_id, [message]);
  } else {
    queue.push(message);
  }
}

export function get_messages(node_id: string): MeshMessage[] {
  mesh_node.get_node(node_id);
  purge_expired_messages(node_id);

  const queue = message_queues.get(node_id);
  if (queue === undefined) {
    return [];
  }

  const messages = [...queue];
  message_queues.set(node_id, []);
  return messages;
}

export function subscribe(
  node_id: string,
  topic: string,
  callback: (message: MeshMessage) => void,
): void {
  mesh_node.get_node(node_id);

  const existing = subscriptions.find(
    (sub) => sub.node_id === node_id && sub.topic === topic,
  );
  if (existing !== undefined) {
    throw new MessageValidationError(`Node ${node_id} already subscribed to topic ${topic}`);
  }

  subscriptions.push({ node_id, topic, callback });
  logger.debug({ node_id, topic }, 'Topic subscription added');
}

export function unsubscribe(node_id: string, topic: string): void {
  const index = subscriptions.findIndex(
    (sub) => sub.node_id === node_id && sub.topic === topic,
  );
  if (index >= 0) {
    subscriptions.splice(index, 1);
  }
}

export function get_pending_count(node_id: string): number {
  const queue = message_queues.get(node_id);
  if (queue === undefined) {
    return 0;
  }
  return queue.length;
}

function purge_expired_messages(node_id: string): void {
  const queue = message_queues.get(node_id);
  if (queue === undefined) {
    return;
  }

  const now = Date.now();
  const valid = queue.filter((msg) => {
    const sent_at = new Date(msg.timestamp).getTime();
    return now - sent_at < msg.ttl;
  });

  if (valid.length !== queue.length) {
    const purged = queue.length - valid.length;
    logger.debug({ node_id, purged }, 'Purged expired messages');
  }

  message_queues.set(node_id, valid);
}
