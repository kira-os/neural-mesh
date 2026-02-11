export class MeshError extends Error {
  public readonly status_code: number;

  constructor(message: string, status_code: number) {
    super(message);
    this.name = 'MeshError';
    this.status_code = status_code;
  }
}

export class NodeNotFoundError extends MeshError {
  public readonly node_id: string;

  constructor(node_id: string) {
    super(`Node not found: ${node_id}`, 404);
    this.name = 'NodeNotFoundError';
    this.node_id = node_id;
  }
}

export class NodeAlreadyExistsError extends MeshError {
  public readonly node_id: string;

  constructor(node_id: string) {
    super(`Node already exists: ${node_id}`, 409);
    this.name = 'NodeAlreadyExistsError';
    this.node_id = node_id;
  }
}

export class MessageValidationError extends MeshError {
  public readonly details: string;

  constructor(details: string) {
    super(`Invalid message: ${details}`, 400);
    this.name = 'MessageValidationError';
    this.details = details;
  }
}

export class TaskNotFoundError extends MeshError {
  public readonly task_id: string;

  constructor(task_id: string) {
    super(`Task not found: ${task_id}`, 404);
    this.name = 'TaskNotFoundError';
    this.task_id = task_id;
  }
}

export class TaskTransitionError extends MeshError {
  public readonly task_id: string;
  public readonly from_status: string;
  public readonly to_status: string;

  constructor(task_id: string, from_status: string, to_status: string) {
    super(`Invalid task transition for ${task_id}: ${from_status} → ${to_status}`, 400);
    this.name = 'TaskTransitionError';
    this.task_id = task_id;
    this.from_status = from_status;
    this.to_status = to_status;
  }
}

export class MemoryNotFoundError extends MeshError {
  public readonly memory_id: string;

  constructor(memory_id: string) {
    super(`Memory entry not found: ${memory_id}`, 404);
    this.name = 'MemoryNotFoundError';
    this.memory_id = memory_id;
  }
}

export class DatabaseError extends MeshError {
  public readonly original_error: string;

  constructor(operation: string, original_error: string) {
    super(`Database error during ${operation}: ${original_error}`, 500);
    this.name = 'DatabaseError';
    this.original_error = original_error;
  }
}

export class AuthenticationError extends MeshError {
  constructor(reason: string) {
    super(`Authentication failed: ${reason}`, 401);
    this.name = 'AuthenticationError';
  }
}
