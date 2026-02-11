export interface MeshNode {
  id: string;
  name: string;
  capabilities: string[];
  trust_score: number;
  connected_at: string;
  last_seen: string;
}

export interface MeshMessage {
  id: string;
  from: string;
  to: string;
  type: 'request' | 'response' | 'event' | 'heartbeat';
  topic: string;
  payload: Record<string, unknown>;
  timestamp: string;
  ttl: number;
}

export interface SharedMemoryEntry {
  id: string;
  author: string;
  content: string;
  embedding: number[];
  importance: number;
  tags: string[];
  created_at: string;
}

export interface MeshTask {
  id: string;
  creator: string;
  assignee: string | null;
  description: string;
  status: TaskStatus;
  result: Record<string, unknown> | null;
  created_at: string;
  completed_at: string | null;
}

export type TaskStatus = 'pending' | 'assigned' | 'in_progress' | 'completed' | 'failed';

export type MessageType = 'request' | 'response' | 'event' | 'heartbeat';

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id: string;
  method: string;
  params: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string;
  result?: unknown;
  error?: JsonRpcError;
}

export interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

export interface TopicSubscription {
  node_id: string;
  topic: string;
  callback: (message: MeshMessage) => void;
}

export interface TrustEvent {
  type: 'task_completed' | 'task_failed' | 'message_sent' | 'message_timeout' | 'heartbeat';
  node_id: string;
  timestamp: string;
}

export interface TaskFilter {
  status?: TaskStatus;
  creator?: string;
  assignee?: string;
}
