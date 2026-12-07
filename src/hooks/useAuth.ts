'use client';

import { useState, useEffect, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';

export interface UserProfile {
  id: string;
  email: string;
  name?: string;
  phone?: string;
}

const ACTIVE_USER_KEY = 'vishnu-active-user';

function readLocalActiveUser(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      localStorage.getItem(ACTIVE_USER_KEY) || localStorage.getItem('vishnu-demo-user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.email ? (parsed as UserProfile) : null;
  } catch {
    return null;
  }
}

function writeLocalActiveUser(user: UserProfile | null) {
  if (typeof window === 'undefined') return;
  if (user) {
    localStorage.setItem(ACTIVE_USER_KEY, JSON.stringify(user));
    localStorage.removeItem('vishnu-demo-user');
  } else {
    localStorage.removeItem(ACTIVE_USER_KEY);
    localStorage.removeItem('vishnu-demo-user');
  }
}

export function useAuth() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const cached = readLocalActiveUser();
    if (cached) {
      setUser(cached);
    }

    const hydrateSession = async () => {
      try {
        const res = await fetch('/api/store/auth-session', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data?.user && data.user.email && active) {
            setUser(data.user);
            writeLocalActiveUser(data.user);
            setLoading(false);
            return;
          }
        }
      } catch {
        // Fallback cleanly when offline
      }

      // Optional Supabase session fallback if configured
      try {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        if (
          supabaseUrl &&
          !supabaseUrl.includes('placeholder') &&
          !supabaseUrl.includes('your-project')
        ) {
          const supabase = createClient();
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (session?.user && active) {
            const cleanEmail = (session.user.email || '').toLowerCase();
            const u: UserProfile = {
              id: session.user.id,
              email: cleanEmail,
              name: session.user.user_metadata?.name || cleanEmail.split('@')[0],
              phone: session.user.phone || session.user.user_metadata?.phone || '',
            };
            setUser(u);
            writeLocalActiveUser(u);
          }
        }
      } catch {
        // Ignore
      } finally {
        if (active) setLoading(false);
      }
    };

    hydrateSession();
    return () => {
      active = false;
    };
  }, []);

  const setActiveUserSession = useCallback((nextUser: UserProfile) => {
    writeLocalActiveUser(nextUser);
    setUser(nextUser);
    return nextUser;
  }, []);

  const loginDemo = useCallback(
    (email: string, name?: string, phone?: string) => {
      const cleanEmail = email.trim().toLowerCase();
      const safeTag = cleanEmail.replace(/[^a-z0-9]/g, '_').slice(0, 24);
      const activeUser: UserProfile = {
        id: `usr_${safeTag}`,
        email: cleanEmail,
        name: name || cleanEmail.split('@')[0],
        phone: phone || '',
      };
      return setActiveUserSession(activeUser);
    },
    [setActiveUserSession]
  );

  const loginWithPassword = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ user?: UserProfile; error?: string }> => {
      const res = await fetch('/api/store/auth-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.user) {
        return { error: data.error || 'Invalid email or password.' };
      }
      setActiveUserSession(data.user);
      return { user: data.user };
    },
    [setActiveUserSession]
  );

  const registerWithPassword = useCallback(
    async (
      name: string,
      email: string,
      password: string
    ): Promise<{ user?: UserProfile; error?: string }> => {
      const res = await fetch('/api/store/auth-register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.user) {
        return { error: data.error || 'Could not create account.' };
      }
      setActiveUserSession(data.user);
      return { user: data.user };
    },
    [setActiveUserSession]
  );

  const loginWithGoogleEmail = useCallback(
    async (
      email: string,
      name?: string
    ): Promise<{ user?: UserProfile; error?: string }> => {
      const res = await fetch('/api/store/auth-google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name }),
      });
      const data = await res.json();
      if (!res.ok || !data.user) {
        return { error: data.error || 'Google sign-in failed.' };
      }
      setActiveUserSession(data.user);
      return { user: data.user };
    },
    [setActiveUserSession]
  );

  const updateUserProfile = useCallback(
    async (updates: Partial<UserProfile>) => {
      if (!user) return;
      const updated = { ...user, ...updates };
      setUser(updated);
      writeLocalActiveUser(updated);

      try {
        await fetch('/api/store/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: updated.name,
            phone: updated.phone,
          }),
        });
      } catch {
        // Keep local cache updated if offline
      }
    },
    [user]
  );

  const logout = useCallback(async () => {
    try {
      await fetch('/api/store/auth-logout', { method: 'POST' });
    } catch {
      // Ignore
    }
    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      if (supabaseUrl && !supabaseUrl.includes('placeholder')) {
        const supabase = createClient();
        await supabase.auth.signOut();
      }
    } catch {
      // Ignore
    }
    writeLocalActiveUser(null);
    setUser(null);
  }, []);

  return {
    user,
    loading,
    isAuthenticated: !!user,
    loginDemo,
    loginWithPassword,
    registerWithPassword,
    loginWithGoogleEmail,
    updateUserProfile,
    logout,
  };
}
