import { z } from 'zod';
import { v4 as uuid_v4 } from 'uuid';
import type { JsonRpcRequest, JsonRpcResponse, JsonRpcError } from '../types.js';

export const json_rpc_request_schema = z.object({
  jsonrpc: z.literal('2.0'),
  id: z.string(),
  method: z.string().min(1),
  params: z.record(z.unknown()).default({}),
});

export const json_rpc_response_schema = z.object({
  jsonrpc: z.literal('2.0'),
  id: z.string(),
  result: z.unknown().optional(),
  error: z
    .object({
      code: z.number().int(),
      message: z.string(),
      data: z.unknown().optional(),
    })
    .optional(),
});

export const METHODS = {
  MESH_JOIN: 'mesh.join',
  MESH_LEAVE: 'mesh.leave',
  MESH_DISCOVER: 'mesh.discover',
  MESH_HEARTBEAT: 'mesh.heartbeat',
  MESSAGE_SEND: 'message.send',
  MESSAGE_GET: 'message.get',
  MESSAGE_SUBSCRIBE: 'message.subscribe',
  MEMORY_STORE: 'memory.store',
  MEMORY_RECALL: 'memory.recall',
  MEMORY_SEARCH: 'memory.search',
  TASK_CREATE: 'task.create',
  TASK_ASSIGN: 'task.assign',
  TASK_UPDATE: 'task.update',
  TASK_LIST: 'task.list',
} as const;

export function create_request(method: string, params: Record<string, unknown>): JsonRpcRequest {
  return {
    jsonrpc: '2.0',
    id: uuid_v4(),
    method,
    params,
  };
}

export function create_success_response(id: string, result: unknown): JsonRpcResponse {
  return {
    jsonrpc: '2.0',
    id,
    result,
  };
}

export function create_error_response(id: string, error: JsonRpcError): JsonRpcResponse {
  return {
    jsonrpc: '2.0',
    id,
    error,
  };
}

export const ERROR_CODES = {
  PARSE_ERROR: -32700,
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL_ERROR: -32603,
  NODE_NOT_FOUND: -32001,
  TASK_NOT_FOUND: -32002,
  INVALID_TRANSITION: -32003,
  AUTH_FAILED: -32004,
} as const;

export function serialize(data: JsonRpcRequest | JsonRpcResponse): string {
  return JSON.stringify(data);
}

export function deserialize_request(raw: string): JsonRpcRequest {
  const parsed: unknown = JSON.parse(raw);
  return json_rpc_request_schema.parse(parsed);
}

export function deserialize_response(raw: string): JsonRpcResponse {
  const parsed: unknown = JSON.parse(raw);
  return json_rpc_response_schema.parse(parsed);
}
