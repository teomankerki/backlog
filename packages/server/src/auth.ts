import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';

const SECRET = process.env.JWT_SECRET;
if (!SECRET) throw new Error('JWT_SECRET is not set');

export type Role = 'sysadmin' | 'user';
export interface AuthPayload {
  sub: string;
  role: Role;
  username: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthPayload;
    }
  }
}

export function sign(payload: AuthPayload): string {
  return jwt.sign(payload, SECRET!, { expiresIn: '7d' });
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  try {
    req.auth = jwt.verify(header.slice(7), SECRET!) as AuthPayload;
    next();
  } catch {
    res.status(401).json({ error: 'invalid token' });
  }
}

export function requireSysadmin(req: Request, res: Response, next: NextFunction) {
  if (req.auth?.role !== 'sysadmin') {
    return res.status(403).json({ error: 'sysadmin only' });
  }
  next();
}
