import { Router } from 'express';
import { z } from 'zod';
import * as message_broker from '../services/message_broker.js';
import { MeshError } from '../errors.js';

export const messages_router = Router();

const send_schema = z.object({
  from: z.string().uuid(),
  to: z.string(),
  type: z.enum(['request', 'response', 'event', 'heartbeat']),
  topic: z.string().min(1).max(256),
  payload: z.record(z.unknown()).default({}),
  ttl: z.number().int().positive().optional(),
});

messages_router.post('/api/messages/send', (req, res, next) => {
  try {
    const body = send_schema.parse(req.body);
    const message = message_broker.send_message(body);
    res.status(201).json(message);
  } catch (err) {
    next(err);
  }
});

messages_router.get('/api/messages/:node_id', (req, res, next) => {
  try {
    const node_id = req.params['node_id'];
    if (node_id === undefined) {
      throw new MeshError('Missing node_id parameter', 400);
    }
    const messages = message_broker.get_messages(node_id);
    res.json({ messages, count: messages.length });
  } catch (err) {
    next(err);
  }
});

messages_router.get('/api/messages/:node_id/pending', (req, res, next) => {
  try {
    const node_id = req.params['node_id'];
    if (node_id === undefined) {
      throw new MeshError('Missing node_id parameter', 400);
    }
    const count = message_broker.get_pending_count(node_id);
    res.json({ node_id, pending: count });
  } catch (err) {
    next(err);
  }
});
