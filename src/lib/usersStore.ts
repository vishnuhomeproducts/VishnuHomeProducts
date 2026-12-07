import {
  ensureTursoSchema,
  executeTursoQuery,
  isTursoConfigured,
} from '@/lib/tursoDb';
import { hashPassword, verifyPassword } from '@/lib/authSession';

export interface StoreUser {
  id: string;
  email: string;
  name: string;
  phone: string;
  auth_provider: 'password' | 'google';
  password_hash?: string | null;
  created_at: string;
  updated_at?: string;
}

declare global {
  var __vishnu_memory_users: Map<string, StoreUser> | undefined;
}

function getMemoryUsers(): Map<string, StoreUser> {
  if (!global.__vishnu_memory_users) {
    global.__vishnu_memory_users = new Map<string, StoreUser>();
  }
  return global.__vishnu_memory_users;
}

function makeUserId(email: string): string {
  const safeTag = email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .slice(0, 24);
  return `usr_${safeTag}`;
}

export async function findUserByEmail(email: string): Promise<StoreUser | null> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return null;

  if (isTursoConfigured()) {
    try {
      await ensureTursoSchema();
      const rows = await executeTursoQuery(
        'SELECT id, email, name, phone, password_hash, auth_provider, created_at, updated_at FROM users WHERE email = ? LIMIT 1;',
        [cleanEmail]
      );
      if (Array.isArray(rows) && rows.length > 0) {
        const r = rows[0];
        return {
          id: r.id,
          email: r.email,
          name: r.name || cleanEmail.split('@')[0],
          phone: r.phone || '',
          password_hash: r.password_hash || null,
          auth_provider: r.auth_provider === 'google' ? 'google' : 'password',
          created_at: r.created_at || new Date().toISOString(),
          updated_at: r.updated_at || undefined,
        };
      }
      return null;
    } catch (err) {
      console.warn('Turso user lookup note:', err);
    }
  }

  return getMemoryUsers().get(cleanEmail) || null;
}

export async function registerUserWithPassword(input: {
  email: string;
  name: string;
  password: string;
  phone?: string;
}): Promise<{ user?: StoreUser; error?: string; status?: number }> {
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanName = input.name.trim();
  const cleanPhone = (input.phone || '').trim();

  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { error: 'Please enter a valid email address.', status: 400 };
  }
  if (!input.password || input.password.length < 6) {
    return { error: 'Password must be at least 6 characters.', status: 400 };
  }

  const existing = await findUserByEmail(cleanEmail);
  if (existing) {
    return {
      error: 'An account with this email already exists. Please sign in.',
      status: 409,
    };
  }

  const now = new Date().toISOString();
  const user: StoreUser = {
    id: makeUserId(cleanEmail),
    email: cleanEmail,
    name: cleanName || cleanEmail.split('@')[0],
    phone: cleanPhone,
    password_hash: hashPassword(input.password),
    auth_provider: 'password',
    created_at: now,
    updated_at: now,
  };

  if (isTursoConfigured()) {
    await ensureTursoSchema();
    await executeTursoQuery(
      `INSERT INTO users (id, email, name, phone, password_hash, auth_provider, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        user.id,
        user.email,
        user.name,
        user.phone,
        user.password_hash,
        user.auth_provider,
        user.created_at,
        user.updated_at,
      ]
    );
  } else {
    getMemoryUsers().set(cleanEmail, user);
  }

  return { user };
}

export async function authenticateUserWithPassword(input: {
  email: string;
  password: string;
}): Promise<{ user?: StoreUser; error?: string; status?: number }> {
  const cleanEmail = input.email.trim().toLowerCase();
  if (!cleanEmail || !input.password) {
    return { error: 'Email and password are required.', status: 400 };
  }

  const existing = await findUserByEmail(cleanEmail);
  if (!existing) {
    return {
      error: 'No account found with this email. Please create an account first.',
      status: 401,
    };
  }

  if (existing.auth_provider === 'google' && !existing.password_hash) {
    return {
      error: 'This account uses Google Sign-In. Please click "Google Sign In".',
      status: 401,
    };
  }

  if (!existing.password_hash || !verifyPassword(input.password, existing.password_hash)) {
    return { error: 'Incorrect email or password.', status: 401 };
  }

  return { user: existing };
}

export async function upsertGoogleUser(input: {
  email: string;
  name?: string;
}): Promise<{ user?: StoreUser; error?: string }> {
  const cleanEmail = input.email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { error: 'Please enter a valid Gmail or email address.' };
  }

  const existing = await findUserByEmail(cleanEmail);
  if (existing) {
    return { user: existing };
  }

  const now = new Date().toISOString();
  const user: StoreUser = {
    id: makeUserId(cleanEmail),
    email: cleanEmail,
    name: (input.name || cleanEmail.split('@')[0]).trim(),
    phone: '',
    password_hash: null,
    auth_provider: 'google',
    created_at: now,
    updated_at: now,
  };

  if (isTursoConfigured()) {
    await ensureTursoSchema();
    await executeTursoQuery(
      `INSERT OR IGNORE INTO users (id, email, name, phone, password_hash, auth_provider, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      [user.id, user.email, user.name, user.phone, null, 'google', user.created_at, user.updated_at]
    );
  } else {
    getMemoryUsers().set(cleanEmail, user);
  }

  return { user };
}

export async function updateUserProfileInStore(input: {
  email: string;
  name?: string;
  phone?: string;
}): Promise<StoreUser | null> {
  const cleanEmail = input.email.trim().toLowerCase();
  const existing = await findUserByEmail(cleanEmail);
  if (!existing) return null;

  const updated: StoreUser = {
    ...existing,
    name: input.name !== undefined ? input.name.trim() : existing.name,
    phone: input.phone !== undefined ? input.phone.trim() : existing.phone,
    updated_at: new Date().toISOString(),
  };

  if (isTursoConfigured()) {
    await ensureTursoSchema();
    await executeTursoQuery(
      `UPDATE users SET name = ?, phone = ?, updated_at = ? WHERE email = ?;`,
      [updated.name, updated.phone, updated.updated_at, cleanEmail]
    );
  } else {
    getMemoryUsers().set(cleanEmail, updated);
  }

  return updated;
}
