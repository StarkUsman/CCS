import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { methodToAction, roleCan, type Module } from '../lib/permissions.js';

const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret';

export interface AuthUser {
  userId: number;
  role: string;
}

// Augment Express Request with the authenticated user.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(payload: AuthUser): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '30d' });
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as jwt.JwtPayload;
    // Reject legacy shared-PIN tokens (no user identity) so they re-login.
    if (typeof decoded.userId !== 'number') {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }
    req.user = { userId: decoded.userId, role: String(decoded.role ?? 'VIEWER') };
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
}

// Only ADMIN may pass. Assumes requireAuth ran first.
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

// Gate a module's routes by the caller's role + HTTP verb (GET→view, POST→create, …).
export function perm(module: Module) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const role = req.user?.role;
    if (!role) return res.status(401).json({ error: 'Not authenticated' });
    const action = methodToAction(req.method);
    if (await roleCan(role, module, action)) return next();
    return res.status(403).json({ error: 'You do not have permission to perform this action' });
  };
}
