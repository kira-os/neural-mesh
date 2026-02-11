import { v4 as uuid_v4 } from 'uuid';
import type { MeshTask, TaskStatus, TaskFilter } from '../types.js';
import { TaskNotFoundError, TaskTransitionError } from '../errors.js';
import { query } from '../lib/database.js';
import { logger } from '../lib/logger.js';

const VALID_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  pending: ['assigned', 'failed'],
  assigned: ['in_progress', 'pending', 'failed'],
  in_progress: ['completed', 'failed'],
  completed: [],
  failed: ['pending'],
};

interface TaskRow {
  id: string;
  creator: string;
  assignee: string | null;
  description: string;
  status: string;
  result: Record<string, unknown> | null;
  created_at: Date;
  completed_at: Date | null;
}

export async function create_task(creator: string, description: string): Promise<MeshTask> {
  const id = uuid_v4();

  const result = await query<TaskRow>(
    `INSERT INTO mesh_tasks (id, creator, description, status)
     VALUES ($1, $2, $3, 'pending')
     RETURNING *`,
    [id, creator, description],
  );

  const row = result.rows[0];
  if (row === undefined) {
    throw new Error('Failed to create task: no row returned');
  }

  logger.info({ task_id: id, creator }, 'Task created');
  return row_to_task(row);
}

export async function assign_task(task_id: string, assignee_id: string): Promise<MeshTask> {
  const task = await get_task(task_id);
  validate_transition(task_id, task.status, 'assigned');

  const result = await query<TaskRow>(
    `UPDATE mesh_tasks SET assignee = $1, status = 'assigned' WHERE id = $2 RETURNING *`,
    [assignee_id, task_id],
  );

  const row = result.rows[0];
  if (row === undefined) {
    throw new TaskNotFoundError(task_id);
  }

  logger.info({ task_id, assignee_id }, 'Task assigned');
  return row_to_task(row);
}

export async function update_status(
  task_id: string,
  new_status: TaskStatus,
  result_data?: Record<string, unknown>,
): Promise<MeshTask> {
  const task = await get_task(task_id);
  validate_transition(task_id, task.status, new_status);

  const completed_at = new_status === 'completed' || new_status === 'failed'
    ? new Date()
    : null;

  const result = await query<TaskRow>(
    `UPDATE mesh_tasks
     SET status = $1, result = $2, completed_at = $3
     WHERE id = $4
     RETURNING *`,
    [new_status, result_data !== undefined ? JSON.stringify(result_data) : null, completed_at, task_id],
  );

  const row = result.rows[0];
  if (row === undefined) {
    throw new TaskNotFoundError(task_id);
  }

  logger.info({ task_id, from: task.status, to: new_status }, 'Task status updated');
  return row_to_task(row);
}

export async function get_task(task_id: string): Promise<MeshTask> {
  const result = await query<TaskRow>(
    `SELECT * FROM mesh_tasks WHERE id = $1`,
    [task_id],
  );

  const row = result.rows[0];
  if (row === undefined) {
    throw new TaskNotFoundError(task_id);
  }

  return row_to_task(row);
}

export async function get_tasks(filter?: TaskFilter): Promise<MeshTask[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];
  let param_index = 1;

  if (filter !== undefined) {
    if (filter.status !== undefined) {
      conditions.push(`status = $${param_index}`);
      params.push(filter.status);
      param_index++;
    }
    if (filter.creator !== undefined) {
      conditions.push(`creator = $${param_index}`);
      params.push(filter.creator);
      param_index++;
    }
    if (filter.assignee !== undefined) {
      conditions.push(`assignee = $${param_index}`);
      params.push(filter.assignee);
    }
  }

  const where_clause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await query<TaskRow>(
    `SELECT * FROM mesh_tasks ${where_clause} ORDER BY created_at DESC`,
    params,
  );

  return result.rows.map(row_to_task);
}

function validate_transition(task_id: string, from: TaskStatus, to: TaskStatus): void {
  const allowed = VALID_TRANSITIONS[from];
  if (allowed === undefined || !allowed.includes(to)) {
    throw new TaskTransitionError(task_id, from, to);
  }
}

function row_to_task(row: TaskRow): MeshTask {
  return {
    id: row.id,
    creator: row.creator,
    assignee: row.assignee,
    description: row.description,
    status: row.status as TaskStatus,
    result: row.result,
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    completed_at: row.completed_at instanceof Date ? row.completed_at.toISOString() : null,
  };
}
