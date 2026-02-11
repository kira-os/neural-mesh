import type { Request, Response, NextFunction } from 'express';
import { config } from '../config.js';
import { AuthenticationError } from '../errors.js';

export function auth_middleware(req: Request, _res: Response, next: NextFunction): void {
  const auth_header = req.headers['authorization'];

  if (auth_header === undefined || auth_header === null) {
    throw new AuthenticationError('Missing Authorization header');
  }

  const parts = auth_header.split(' ');
  const scheme = parts[0];
  const token = parts[1];

  if (scheme !== 'Bearer' || token === undefined) {
    throw new AuthenticationError('Invalid Authorization format. Expected: Bearer <token>');
  }

  if (token !== config.API_KEY) {
    throw new AuthenticationError('Invalid API key');
  }

  next();
}
