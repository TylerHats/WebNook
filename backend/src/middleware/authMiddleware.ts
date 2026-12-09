import { Request, Response, NextFunction } from 'express';
import { getCurrentLegalVersion } from '../services/legalService';
import {
  JWT_SECRET,
  extractRequestToken,
  validateTokenAndSession,
  ValidatedSessionUser
} from '../services/sessionService';

export { JWT_SECRET };

export interface AuthenticatedRequest extends Request {
  user?: {
    id: number;
    username: string;
    email: string;
    role: string;
    jti: string;
    terms_accepted_version?: string;
    session_expires_at?: string;
  };
}

const TERMS_EXEMPT_PATHS = new Set([
  '/api/auth/me',
  '/api/auth/accept-terms',
  '/api/auth/logout'
]);

export async function resolveOptionalAuthUser(req: Request): Promise<ValidatedSessionUser | null> {
  const token = extractRequestToken(req);
  if (!token) return null;
  const sessionUser = await validateTokenAndSession(token);
  if (!sessionUser || sessionUser.is_disabled || sessionUser.role === 'system') {
    return null;
  }
  return sessionUser;
}

export async function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractRequestToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const dbUser = await validateTokenAndSession(token);
    if (!dbUser || dbUser.role === 'system') {
      return res.status(401).json({ error: 'Invalid, expired, or revoked session' });
    }

    if (dbUser.is_disabled) {
      const reasonMsg = dbUser.disabled_reason ? `: ${dbUser.disabled_reason}` : '.';
      return res.status(403).json({
        error: `Your account has been disabled${reasonMsg}`,
        code: 'ACCOUNT_DISABLED'
      });
    }

    const currentLegalVersion = await getCurrentLegalVersion();
    const acceptedVersion = (dbUser.terms_accepted_version || '').trim();
    const reqPath = (req.originalUrl || req.url || '').split('?')[0];

    if (acceptedVersion !== currentLegalVersion && !TERMS_EXEMPT_PATHS.has(reqPath)) {
      return res.status(403).json({
        error: 'You must accept the current Terms & Conditions and Privacy Policy to continue using this site.',
        code: 'TERMS_ACCEPTANCE_REQUIRED',
        required_terms_version: currentLegalVersion
      });
    }

    req.user = {
      id: dbUser.id,
      username: dbUser.username,
      email: dbUser.email,
      role: dbUser.role,
      jti: dbUser.jti,
      terms_accepted_version: acceptedVersion,
      session_expires_at: dbUser.expires_at
    };
    next();
  } catch {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}
