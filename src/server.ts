import express from 'express';
import { health_router } from './routes/health.js';
import { mesh_router } from './routes/mesh.js';
import { messages_router } from './routes/messages.js';
import { memory_router } from './routes/memory.js';
import { tasks_router } from './routes/tasks.js';
import { error_handler } from './middleware/error_handler.js';
import { request_logger } from './middleware/request_logger.js';
import { auth_middleware } from './middleware/auth.js';

export function create_app(): express.Application {
  const app = express();

  app.use(express.json({ limit: '10mb' }));
  app.use(request_logger);

  app.use(health_router);

  app.use(auth_middleware);
  app.use(mesh_router);
  app.use(messages_router);
  app.use(memory_router);
  app.use(tasks_router);

  app.use(error_handler);

  return app;
}
