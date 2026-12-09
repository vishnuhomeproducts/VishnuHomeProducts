import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const rateLimitMap = new Map();

export function middleware(request: NextRequest) {
  // Prefer Cloudflare/proxy real client IP (first IP in x-forwarded-for) so shared proxy/NAT users aren't collapsed
  const forwarded = request.headers.get('x-forwarded-for');
  const firstForwardedIp = forwarded ? forwarded.split(',')[0]?.trim() : '';
  const ip =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-real-ip') ||
    firstForwardedIp ||
    '127.0.0.1';
  const path = request.nextUrl.pathname;

  // Rate limit: checkout, admin auth, and customer auth routes
  const isAuthRoute =
    path.startsWith('/api/auth') ||
    path === '/api/admin/auth' ||
    path.startsWith('/api/store/auth-');

  if (path.startsWith('/api/razorpay') || isAuthRoute) {
    const key = `${ip}:${path}`;
    const now = Date.now();
    const windowMs = 60 * 1000; // 1 minute
    const limit = isAuthRoute ? 15 : 60;

    const record = rateLimitMap.get(key) ?? { count: 0, start: now };
    if (now - record.start > windowMs) {
      record.count = 0;
      record.start = now;
    }
    record.count++;
    rateLimitMap.set(key, record);

    if (record.count > limit) {
      return NextResponse.json({ error: 'Too many requests. Please try again shortly.' }, { status: 429 });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/api/razorpay/:path*', '/api/auth/:path*', '/api/admin/auth', '/api/store/:path*'],
};
