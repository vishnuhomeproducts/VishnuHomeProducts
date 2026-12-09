'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  KeyRound,
  UserCheck,
  LogOut,
  ExternalLink,
  Copy,
  Check,
  Lock,
} from 'lucide-react';

declare global {
  interface Window {
    SwaggerUIBundle?: any;
  }
}

export default function ApiDocsPage() {
  const swaggerUiRef = useRef<any>(null);
  const [swaggerReady, setSwaggerReady] = useState(false);
  const [swaggerError, setSwaggerError] = useState<string | null>(null);

  // Admin auth state
  const [adminAuth, setAdminAuth] = useState(false);
  const [adminPin, setAdminPin] = useState('');
  const [adminToken, setAdminToken] = useState('');
  const [adminMsg, setAdminMsg] = useState<string | null>(null);
  const [adminBusy, setAdminBusy] = useState(false);

  // Customer auth state
  const [customerUser, setCustomerUser] = useState<{
    id: string;
    email: string;
    name: string;
  } | null>(null);
  const [custEmail, setCustEmail] = useState('');
  const [custPassword, setCustPassword] = useState('');
  const [custName, setCustName] = useState('');
  const [custMode, setCustMode] = useState<'login' | 'register'>('login');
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

  useEffect(() => {
    // Check existing cookie sessions on load
    fetch('/api/admin/auth', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setAdminAuth(Boolean(d?.authenticated)))
      .catch(() => {});

    fetch('/api/store/auth-session', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setCustomerUser(d?.user || null))
      .catch(() => {});

    if (typeof window !== 'undefined') {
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
    }
  }, []);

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
      setAdminAuth(true);
      setAdminPin('');
      if (data.token) {
        setAdminToken(data.token);
        authorizeSwaggerBearer(data.token);
      }
      setAdminMsg('Admin session active (cookie + Bearer token applied).');
    } catch {
      setAdminMsg('Failed to sign in.');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleAdminLogout = async () => {
    await fetch('/api/admin/auth', { method: 'DELETE' }).catch(() => {});
    setAdminAuth(false);
    setAdminToken('');
    setAdminMsg('Admin logged out.');
  };

  const handleCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!custEmail.trim() || !custPassword) return;
    setCustBusy(true);
    setCustMsg(null);
    try {
      const endpoint = custMode === 'register' ? '/api/store/auth-register' : '/api/store/auth-login';
      const payload =
        custMode === 'register'
          ? { name: custName.trim() || custEmail.split('@')[0], email: custEmail.trim(), password: custPassword }
          : { email: custEmail.trim(), password: custPassword };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.user) {
        setCustMsg(data?.error || 'Authentication failed');
        return;
      }
      setCustomerUser(data.user);
      setCustPassword('');
      if (data.token) {
        setCustToken(data.token);
        authorizeSwaggerBearer(data.token);
      }
      setCustMsg(`Signed in as ${data.user.email} (cookie + Bearer applied).`);
    } catch {
      setCustMsg('Authentication failed.');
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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <link rel="stylesheet" href="/swagger/swagger-ui.css" />

      {/* Top Backend Console Header */}
      <header className="bg-[#111319] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img src="/logo.png" alt="Vishnu Home Products" className="h-7 w-auto shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-bold text-base sm:text-lg tracking-tight">
                  Backend API Explorer (Swagger UI)
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold uppercase">
                  OpenAPI 3.0
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate">
                Live REST API endpoints used by Vishnu Home Products Storefront &amp; Admin
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap text-xs">
            <a
              href="/api/openapi.json"
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <span>openapi.json</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <Link
              href="/lucky"
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 font-semibold transition-colors"
            >
              Admin Panel
            </Link>
            <Link
              href="/shop"
              className="px-3 py-1.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white font-bold transition-colors"
            >
              Storefront
            </Link>
          </div>
        </div>
      </header>

      {/* Interactive Auth Bar (Cookie + Bearer Auto-Authorize) */}
      <section className="max-w-7xl mx-auto px-4 pt-5">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Admin PIN Login Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-rose-50 text-[#dc2626] flex items-center justify-center">
                  <KeyRound className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Admin Auth (<code className="text-xs text-[#dc2626]">/api/admin/auth</code>)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Required for Admin Products CRUD, Orders, Coupons &amp; Uploads
                  </p>
                </div>
              </div>

              {adminAuth ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Admin Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                  <Lock className="w-3 h-3" />
                  Locked
                </span>
              )}
            </div>

            {adminAuth ? (
              <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                <div className="text-xs text-emerald-700 font-medium">
                  Session cookie is active for all Swagger Admin calls.
                </div>
                <div className="flex items-center gap-2">
                  {adminToken && (
                    <button
                      type="button"
                      onClick={() => copyToken('admin', adminToken)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      {copiedRole === 'admin' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedRole === 'admin' ? 'Token Copied & Applied' : 'Apply Bearer Token'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleAdminLogout}
                    className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-[#dc2626] text-xs font-bold inline-flex items-center gap-1"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Logout Admin</span>
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleAdminLogin} className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                <input
                  type="password"
                  value={adminPin}
                  onChange={(e) => setAdminPin(e.target.value)}
                  placeholder="Enter Admin Security PIN"
                  className="flex-1 min-w-0 px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:border-[#dc2626]"
                />
                <button
                  type="submit"
                  disabled={adminBusy}
                  className="px-4 py-2 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold whitespace-nowrap disabled:opacity-50"
                >
                  {adminBusy ? 'Verifying...' : 'Login Admin'}
                </button>
              </form>
            )}

            {adminMsg && (
              <p className="text-[11px] font-medium text-slate-600">{adminMsg}</p>
            )}
          </div>

          {/* Customer Email/Password Login Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                  <UserCheck className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Customer Auth (<code className="text-xs text-amber-700">/api/store/auth-login</code>)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    For <code className="text-[10px]">/api/orders/user</code>,{' '}
                    <code className="text-[10px]">/api/store/auth-session</code> &amp; profile APIs
                  </p>
                </div>
              </div>

              {!customerUser && (
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setCustMode('login')}
                    className={`px-2.5 py-1 rounded-md ${
                      custMode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustMode('register')}
                    className={`px-2.5 py-1 rounded-md ${
                      custMode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    Register
                  </button>
                </div>
              )}
            </div>

            {customerUser ? (
              <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                <div className="text-xs text-emerald-700 font-medium">
                  Signed in as <strong>{customerUser.name}</strong> ({customerUser.email})
                </div>
                <div className="flex items-center gap-2">
                  {custToken && (
                    <button
                      type="button"
                      onClick={() => copyToken('customer', custToken)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      {copiedRole === 'customer' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedRole === 'customer' ? 'Token Copied & Applied' : 'Apply Bearer Token'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCustomerLogout}
                    className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-[#dc2626] text-xs font-bold inline-flex items-center gap-1"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCustomerSubmit} className="flex items-center gap-2 flex-wrap">
                {custMode === 'register' && (
                  <input
                    type="text"
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    placeholder="Full name"
                    className="w-full sm:w-32 px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:border-amber-600"
                  />
                )}
                <input
                  type="email"
                  required
                  value={custEmail}
                  onChange={(e) => setCustEmail(e.target.value)}
                  placeholder="Customer email"
                  className="flex-1 min-w-[140px] px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:border-amber-600"
                />
                <input
                  type="password"
                  required
                  value={custPassword}
                  onChange={(e) => setCustPassword(e.target.value)}
                  placeholder="Password"
                  className="flex-1 min-w-[120px] px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:border-amber-600"
                />
                <button
                  type="submit"
                  disabled={custBusy}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold whitespace-nowrap disabled:opacity-50"
                >
                  {custBusy ? 'Please wait...' : custMode === 'register' ? 'Create Account' : 'Sign In'}
                </button>
              </form>
            )}

            {custMsg && (
              <p className="text-[11px] font-medium text-slate-600">{custMsg}</p>
            )}
          </div>
        </div>
      </section>

      {/* Swagger UI Container */}
      <main className="max-w-7xl mx-auto px-2 sm:px-4 py-4">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden min-h-[500px]">
          {!swaggerReady && (
            <div className="p-8 text-center text-xs text-slate-500">
              {swaggerError ? (
                <span className="text-[#dc2626] font-semibold">{swaggerError}</span>
              ) : (
                <>Loading interactive Swagger UI from <code>/api/openapi.json</code>...</>
              )}
            </div>
          )}
          <div id="swagger-ui" />
        </div>
      </main>
    </div>
  );
}
