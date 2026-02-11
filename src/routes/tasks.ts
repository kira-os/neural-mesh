import { Router } from 'express';
import { z } from 'zod';
import * as task_coordinator from '../services/task_coordinator.js';
import { MeshError } from '../errors.js';

export const tasks_router = Router();

const create_schema = z.object({
  creator: z.string().uuid(),
  description: z.string().min(1).max(2048),
});

const assign_schema = z.object({
  assignee: z.string().uuid(),
});

const update_status_schema = z.object({
  status: z.enum(['pending', 'assigned', 'in_progress', 'completed', 'failed']),
  result: z.record(z.unknown()).optional(),
});

const list_query_schema = z.object({
  status: z.enum(['pending', 'assigned', 'in_progress', 'completed', 'failed']).optional(),
  creator: z.string().uuid().optional(),
  assignee: z.string().uuid().optional(),
});

tasks_router.post('/api/tasks', async (req, res, next) => {
  try {
    const body = create_schema.parse(req.body);
    const task = await task_coordinator.create_task(body.creator, body.description);
    res.status(201).json(task);
  } catch (err) {
    next(err);
  }
});

tasks_router.get('/api/tasks', async (req, res, next) => {
  try {
    const filter = list_query_schema.parse(req.query);
    const tasks = await task_coordinator.get_tasks(filter);
    res.json({ tasks, count: tasks.length });
  } catch (err) {
    next(err);
  }
});

tasks_router.get('/api/tasks/:task_id', async (req, res, next) => {
  try {
    const task_id = req.params['task_id'];
    if (task_id === undefined) {
      throw new MeshError('Missing task_id parameter', 400);
    }
    const task = await task_coordinator.get_task(task_id);
    res.json(task);
  } catch (err) {
    next(err);
  }
});

tasks_router.post('/api/tasks/:task_id/assign', async (req, res, next) => {
  try {
    const task_id = req.params['task_id'];
    if (task_id === undefined) {
      throw new MeshError('Missing task_id parameter', 400);
    }
    const body = assign_schema.parse(req.body);
    const task = await task_coordinator.assign_task(task_id, body.assignee);
    res.json(task);
  } catch (err) {
    next(err);
  }
});

tasks_router.patch('/api/tasks/:task_id/status', async (req, res, next) => {
  try {
    const task_id = req.params['task_id'];
    if (task_id === undefined) {
      throw new MeshError('Missing task_id parameter', 400);
    }
    const body = update_status_schema.parse(req.body);
    const task = await task_coordinator.update_status(task_id, body.status, body.result);
    res.json(task);
  } catch (err) {
    next(err);
  }
});
