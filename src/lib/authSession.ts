import crypto from 'crypto';

export const CUSTOMER_COOKIE_NAME = 'vh_customer_session';
export const ADMIN_COOKIE_NAME = 'vh_admin_session';

export interface SessionPayload {
  id: string;
  email: string;
  name?: string;
  phone?: string;
  role: 'customer' | 'admin';
  exp: number;
}

function getSigningSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.CRON_SECRET ||
    process.env.TURSO_AUTH_TOKEN ||
    'vhp_dev_fallback_secret_change_in_prod'
  );
}

/**
 * Hash a password using Node's native crypto.scryptSync with a random 16-byte salt.
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

/**
 * Constant-time password verification against a stored salt:hash string.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

/**
 * Create an HMAC-SHA256 signed session token (base64url payload + signature).
 */
export function signSessionToken(
  payload: Omit<SessionPayload, 'exp'>,
  ttlSeconds: number = 60 * 60 * 24 * 14 // 14 days
): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const data = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

/**
 * Verify and decode an HMAC-SHA256 signed session token.
 */
export function verifySessionToken(token: string | null | undefined): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  if (!data || !sig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(data)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const decoded = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload;
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function getCookieFromRequest(req: Request, cookieName: string): string | null {
  const cookieHeader = req.headers.get('cookie') || '';
  if (!cookieHeader) return null;

  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const name = part.slice(0, eqIdx).trim();
    if (name === cookieName) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

export function getBearerTokenFromRequest(req: Request): string | null {
  const auth = req.headers.get('authorization') || req.headers.get('Authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    const token = auth.slice(7).trim();
    return token || null;
  }
  return null;
}

export function verifyCustomerSession(req: Request): SessionPayload | null {
  const token = getBearerTokenFromRequest(req) || getCookieFromRequest(req, CUSTOMER_COOKIE_NAME);
  const payload = verifySessionToken(token);
  if (payload && payload.role === 'customer') return payload;
  return null;
}

export function verifyAdminSession(req: Request): SessionPayload | null {
  const token = getBearerTokenFromRequest(req) || getCookieFromRequest(req, ADMIN_COOKIE_NAME);
  const payload = verifySessionToken(token);
  if (payload && payload.role === 'admin') return payload;
  return null;
}
