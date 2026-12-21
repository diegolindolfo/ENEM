import type { Request, Response, NextFunction } from 'express';
import {
  verifyFirebaseIdToken,
  hasServiceAccountCredentials,
  getAdminDb,
  getBootstrapAdminEmails,
} from '../lib/firebaseAdmin.js';

export type ServerUserRole = 'student' | 'corrector' | 'admin';

export interface AuthUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  role: ServerUserRole;
}

export interface AuthMiddlewareDeps {
  verifyToken?: (token: string) => Promise<{ uid: string; email?: string; email_verified?: boolean }>;
  resolveRole?: (uid: string, email: string, emailVerified: boolean) => Promise<ServerUserRole>;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      authUser?: AuthUser;
      uid?: string;
      email?: string;
    }
  }
}

const ROLE_CACHE_TTL_MS = 30_000;
const roleCache = new Map<string, { role: ServerUserRole; expiresAt: number }>();

export function invalidateRoleCache(uid: string) {
  roleCache.delete(uid);
}

export async function defaultResolveRole(
  uid: string,
  email: string,
  emailVerified: boolean
): Promise<ServerUserRole> {
  const cached = roleCache.get(uid);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.role;
  }

  const normalizedEmail = (email || '').toLowerCase();
  const isBootstrapAdmin =
    emailVerified && Boolean(normalizedEmail) && getBootstrapAdminEmails().includes(normalizedEmail);

  let resolved: ServerUserRole = isBootstrapAdmin ? 'admin' : 'student';

  if (hasServiceAccountCredentials()) {
    try {
      const userRef = getAdminDb().collection('users').doc(uid);
      const snap = await userRef.get();
      if (snap.exists) {
        const docRole = snap.data()?.role;
        if (docRole === 'student' || docRole === 'corrector' || docRole === 'admin') {
          resolved = docRole;
        }
      }
      if (process.env.NODE_ENV === 'production' && isBootstrapAdmin && resolved !== 'admin') {
        resolved = 'admin';
        await userRef.set(
          { role: 'admin', updatedAt: new Date().toISOString() },
          { merge: true }
        );
      }
    } catch (err) {
      console.warn('Could not read user role from Admin Firestore, using fallback:', err);
    }
  }

  roleCache.set(uid, { role: resolved, expiresAt: Date.now() + ROLE_CACHE_TTL_MS });
  return resolved;
}

export function createAuthMiddleware(deps: AuthMiddlewareDeps = {}) {
  const verify = deps.verifyToken ?? verifyFirebaseIdToken;
  const resolveRole = deps.resolveRole ?? defaultResolveRole;

  return async function requireAuth(req: Request, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Não autorizado. Faça login para continuar.' });
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      return res.status(401).json({ error: 'Token de autenticação ausente.' });
    }

    try {
      const decoded = await verify(token);
      const email = decoded.email || '';
      const emailVerified = Boolean(decoded.email_verified);
      const role = await resolveRole(decoded.uid, email, emailVerified);

      req.authUser = {
        uid: decoded.uid,
        email,
        emailVerified,
        role,
      };
      req.uid = decoded.uid;
      req.email = email;
      return next();
    } catch (error) {
      console.warn('Token verification failed:', error);
      return res.status(401).json({ error: 'Sessão inválida ou expirada. Faça login novamente.' });
    }
  };
}

export function requireRole(...allowedRoles: ServerUserRole[]) {
  return function roleGuard(req: Request, res: Response, next: NextFunction) {
    const role = req.authUser?.role;
    if (!role || !allowedRoles.includes(role)) {
      return res.status(403).json({
        error: 'Acesso negado. Você não tem permissão para executar esta operação.',
      });
    }
    return next();
  };
}
