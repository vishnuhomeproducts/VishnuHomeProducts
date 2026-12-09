'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  UserCheck,
  LogOut,
  ExternalLink,
  Copy,
  Check,
  Lock,
  ArrowLeft,
} from 'lucide-react';

declare global {
  interface Window {
    SwaggerUIBundle?: any;
  }
}

export default function ProtectedAdminApiDocsPage() {
  const swaggerUiRef = useRef<any>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [adminAuth, setAdminAuth] = useState(false);

  const [swaggerReady, setSwaggerReady] = useState(false);
  const [swaggerError, setSwaggerError] = useState<string | null>(null);

  // Admin PIN state
  const [adminPin, setAdminPin] = useState('');
  const [adminToken, setAdminToken] = useState('');
  const [adminMsg, setAdminMsg] = useState<string | null>(null);
  const [adminBusy, setAdminBusy] = useState(false);

  // Optional Customer Auth Tester state (only rendered after Admin unlock)
  const [customerUser, setCustomerUser] = useState<{
    id: string;
    email: string;
    name: string;
  } | null>(null);
  const [custEmail, setCustEmail] = useState('');
  const [custPassword, setCustPassword] = useState('');
  const [custToken, setCustToken] = useState('');
  const [custMsg, setCustMsg] = useState<string | null>(null);
  const [custBusy, setCustBusy] = useState(false);
  const [copiedRole, setCopiedRole] = useState<'admin' | 'customer' | null>(null);

  const authorizeSwaggerBearer = (token: string) => {
    if (!token || !swaggerUiRef.current?.preauthorizeApiKey) return;
    try {
      swaggerUiRef.current.preauthorizeApiKey('BearerAuth', token);
    } catch {}
  };

  const initSwagger = () => {
    if (typeof window === 'undefined' || !window.SwaggerUIBundle || swaggerUiRef.current) return;
    swaggerUiRef.current = window.SwaggerUIBundle({
      url: '/api/openapi.json',
      dom_id: '#swagger-ui',
      deepLinking: true,
      persistAuthorization: true,
      docExpansion: 'list',
      defaultModelsExpandDepth: 1,
      tryItOutEnabled: true,
      requestInterceptor: (req: any) => {
        req.credentials = 'include';
        return req;
      },
    });
    setSwaggerReady(true);
  };

  // 1. Check existing admin session ONLY on initial load
  useEffect(() => {
    fetch('/api/admin/auth', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setAdminAuth(Boolean(d?.authenticated)))
      .catch(() => setAdminAuth(false))
      .finally(() => setAuthChecked(true));
  }, []);

  // 2. Only load Swagger UI bundle and customer session AFTER admin PIN is verified
  useEffect(() => {
    if (!adminAuth || typeof window === 'undefined') return;

    fetch('/api/store/auth-session', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setCustomerUser(d?.user || null))
      .catch(() => {});

    if (window.SwaggerUIBundle) {
      initSwagger();
    } else {
      const existing = document.getElementById('swagger-ui-bundle-script') as HTMLScriptElement | null;
      if (existing) {
        existing.addEventListener('load', initSwagger);
      } else {
        const script = document.createElement('script');
        script.id = 'swagger-ui-bundle-script';
        script.src = '/swagger/swagger-ui-bundle.js';
        script.async = true;
        script.onload = () => initSwagger();
        script.onerror = () => setSwaggerError('Failed to load Swagger UI bundle.');
        document.body.appendChild(script);
      }
    }
  }, [adminAuth]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPin.trim()) return;
    setAdminBusy(true);
    setAdminMsg(null);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: adminPin.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.authenticated) {
        setAdminMsg(data?.error || 'Invalid security PIN');
        return;
      }
      setAdminPin('');
      if (data.token) {
        setAdminToken(data.token);
      }
      setAdminAuth(true);
    } catch {
      setAdminMsg('Authentication failed.');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleAdminLogout = async () => {
    await fetch('/api/admin/auth', { method: 'DELETE' }).catch(() => {});
    swaggerUiRef.current = null;
    setSwaggerReady(false);
    setAdminAuth(false);
    setAdminToken('');
    setAdminMsg('Locked.');
  };

  const handleCustomerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!custEmail.trim() || !custPassword) return;
    setCustBusy(true);
    setCustMsg(null);
    try {
      const res = await fetch('/api/store/auth-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: custEmail.trim(), password: custPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.user) {
        setCustMsg(data?.error || 'Invalid email or password');
        return;
      }
      setCustomerUser(data.user);
      setCustPassword('');
      if (data.token) {
        setCustToken(data.token);
        authorizeSwaggerBearer(data.token);
      }
      setCustMsg(`Signed in as ${data.user.email}`);
    } catch {
      setCustMsg('Sign-in failed.');
    } finally {
      setCustBusy(false);
    }
  };

  const handleCustomerLogout = async () => {
    await fetch('/api/store/auth-logout', { method: 'POST' }).catch(() => {});
    setCustomerUser(null);
    setCustToken('');
    setCustMsg('Customer signed out.');
  };

  const copyToken = (role: 'admin' | 'customer', tok: string) => {
    if (!tok) return;
    navigator.clipboard?.writeText(tok);
    authorizeSwaggerBearer(tok);
    setCopiedRole(role);
    setTimeout(() => setCopiedRole(null), 2000);
  };

  // Loading session verification
  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#0c0e14] text-slate-300 flex items-center justify-center p-4">
        <div className="text-xs font-medium tracking-wide">Verifying access...</div>
      </div>
    );
  }

  // Strict Admin Lock Screen — ZERO Swagger UI or endpoints exposed to unauthenticated visitors
  if (!adminAuth) {
    return (
      <div className="min-h-screen bg-[#0c0e14] text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-[#141722] border border-white/10 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-base text-white">Restricted API Console</h1>
              <p className="text-xs text-slate-400">
                Admin Security PIN required to view backend endpoints
              </p>
            </div>
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-3">
            <input
              type="password"
              autoFocus
              required
              value={adminPin}
              onChange={(e) => setAdminPin(e.target.value)}
              placeholder="Enter Admin Security PIN"
              className="w-full px-3.5 py-2.5 text-sm bg-[#0b0d14] border border-white/10 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-rose-500"
            />
            {adminMsg && (
              <div className="text-xs text-rose-400 font-medium">{adminMsg}</div>
            )}
            <button
              type="submit"
              disabled={adminBusy}
              className="w-full py-2.5 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold transition-colors disabled:opacity-50"
            >
              {adminBusy ? 'Verifying...' : 'Unlock API Console'}
            </button>
          </form>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
            <Link href="/" className="inline-flex items-center gap-1 hover:text-white transition-colors">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Storefront</span>
            </Link>
            <Link href="/lucky" className="hover:text-white transition-colors">
              Admin Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Authenticated Admin Swagger View
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <link rel="stylesheet" href="/swagger/swagger-ui.css" />

      <header className="bg-[#111319] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img src="/logo.png" alt="Vishnu Home Products" className="h-7 w-auto shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-bold text-base sm:text-lg tracking-tight">
                  Private Backend API Explorer
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold uppercase">
                  <ShieldCheck className="w-3 h-3" />
                  Admin Authenticated
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate">
                Protected by Admin PIN session &amp; Bearer token verification
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap text-xs">
            {adminToken && (
              <button
                type="button"
                onClick={() => copyToken('admin', adminToken)}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 font-semibold inline-flex items-center gap-1.5"
              >
                {copiedRole === 'admin' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedRole === 'admin' ? 'Bearer Applied' : 'Copy Admin Bearer'}</span>
              </button>
            )}
            <a
              href="/api/openapi.json"
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 font-semibold inline-flex items-center gap-1.5"
            >
              <span>openapi.json</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <Link
              href="/lucky"
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 font-semibold"
            >
              Admin Hub
            </Link>
            <button
              type="button"
              onClick={handleAdminLogout}
              className="px-3 py-1.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white font-bold inline-flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Lock</span>
            </button>
          </div>
        </div>
      </header>

      {/* Optional Customer Test Session Switcher */}
      <section className="max-w-7xl mx-auto px-4 pt-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <UserCheck className="w-4 h-4 text-amber-700 shrink-0" />
            <span className="font-bold text-slate-800">Test Customer Session:</span>
            {customerUser ? (
              <span className="text-emerald-700 font-semibold">
                {customerUser.name} ({customerUser.email})
              </span>
            ) : (
              <span className="text-slate-500">Not signed in as customer</span>
            )}
            {custMsg && <span className="text-slate-500">• {custMsg}</span>}
          </div>

          {customerUser ? (
            <div className="flex items-center gap-2">
              {custToken && (
                <button
                  type="button"
                  onClick={() => copyToken('customer', custToken)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1"
                >
                  {copiedRole === 'customer' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span>Use Customer Bearer</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleCustomerLogout}
                className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-[#dc2626] text-xs font-bold"
              >
                Sign Out Customer
              </button>
            </div>
          ) : (
            <form onSubmit={handleCustomerLogin} className="flex items-center gap-2 flex-wrap">
              <input
                type="email"
                required
                value={custEmail}
                onChange={(e) => setCustEmail(e.target.value)}
                placeholder="Customer email"
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-amber-600"
              />
              <input
                type="password"
                required
                value={custPassword}
                onChange={(e) => setCustPassword(e.target.value)}
                placeholder="Password"
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-amber-600"
              />
              <button
                type="submit"
                disabled={custBusy}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-black text-white text-xs font-bold"
              >
                {custBusy ? 'Wait...' : 'Sign In'}
              </button>
            </form>
          )}
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-2 sm:px-4 py-4">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden min-h-[500px]">
          {!swaggerReady && (
            <div className="p-8 text-center text-xs text-slate-500">
              {swaggerError ? (
                <span className="text-[#dc2626] font-semibold">{swaggerError}</span>
              ) : (
                <>Loading Swagger UI...</>
              )}
            </div>
          )}
          <div id="swagger-ui" />
        </div>
      </main>
    </div>
  );
}
