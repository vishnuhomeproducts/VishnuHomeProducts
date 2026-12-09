import { NextResponse } from 'next/server';
import { isTursoConfigured } from '@/lib/tursoDb';
import {
  CUSTOMER_COOKIE_NAME,
  signSessionToken,
  verifyAdminSession,
  verifyCustomerSession,
} from '@/lib/authSession';
import {
  authenticateUserWithPassword,
  findUserByEmail,
  registerUserWithPassword,
  updateUserProfileInStore,
  upsertGoogleUser,
} from '@/lib/usersStore';
import {
  getAllCoupons,
  validateStoreCoupon,
  getAllQueries,
  addCustomerQuery,
  updateCustomerQueryStatus,
  getAllReviews,
  addProductReview,
  toggleReviewApproval,
  deleteReviewById,
  getStoreConfig,
  updateStoreConfig,
} from '@/lib/storeData';

export async function GET(
  req: Request,
  { params }: { params: { slug: string[] } }
) {
  const action = params.slug?.[0] || '';

  // 0. Health Check / Keep-Alive Ping: /api/store/health
  if (action === 'health') {
    return NextResponse.json(
      {
        status: 'ok',
        service: 'vishnu-home-products',
        database: isTursoConfigured() ? 'turso' : 'local',
        timestamp: new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  // 1. Coupons Validation / Listing
  if (action === 'coupons-validate' || action === 'coupons') {
    try {
      const coupons = await getAllCoupons();
      const activeCoupons = coupons.filter((c) => c.active);
      return NextResponse.json(
        { coupons: activeCoupons },
        { headers: { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=86400' } }
      );
    } catch {
      return NextResponse.json({ coupons: [] });
    }
  }

  // 2. Customer Queries (Admin only — contains customer phone/email PII)
  if (action === 'queries') {
    if (!verifyAdminSession(req)) {
      return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
    }
    try {
      const queries = await getAllQueries();
      return NextResponse.json({ queries }, { headers: { 'Cache-Control': 'no-store' } });
    } catch {
      return NextResponse.json({ error: 'Failed to load queries' }, { status: 500 });
    }
  }

  // 3. Customer Product Reviews (approved reviews public; all=true requires Admin)
  if (action === 'reviews') {
    try {
      const { searchParams } = new URL(req.url);
      const slug = searchParams.get('slug') || undefined;
      const all = searchParams.get('all') === 'true';
      if (all && !verifyAdminSession(req)) {
        return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
      }
      const reviews = await getAllReviews(!all, slug);
      return NextResponse.json(
        { reviews },
        {
          headers: {
            'Cache-Control': all
              ? 'no-store'
              : 'public, s-maxage=1800, stale-while-revalidate=86400',
          },
        }
      );
    } catch {
      return NextResponse.json({ error: 'Failed to load reviews' }, { status: 500 });
    }
  }

  // 4. Store Settings
  if (action === 'settings') {
    try {
      const settings = await getStoreConfig();
      return NextResponse.json(
        { settings },
        { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } }
      );
    } catch (err: any) {
      return NextResponse.json({ error: err.message || 'Failed to fetch settings' }, { status: 500 });
    }
  }

  // 5. Current Authenticated Customer Session: GET /api/store/auth-session
  if (action === 'auth-session') {
    const session = verifyCustomerSession(req);
    if (!session) {
      return NextResponse.json({ user: null }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const dbUser = await findUserByEmail(session.email);
    return NextResponse.json(
      {
        user: {
          id: dbUser?.id || session.id,
          email: session.email,
          name: dbUser?.name || session.name || session.email.split('@')[0],
          phone: dbUser?.phone || session.phone || '',
        },
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json({ error: 'Not found' }, { status: 404 });
}

export async function POST(
  req: Request,
  { params }: { params: { slug: string[] } }
) {
  const action = params.slug?.[0] || '';

  // 1. Validate Coupon
  if (action === 'coupons-validate' || action === 'coupons') {
    try {
      const { code, subtotal = 0 } = await req.json();
      const result = await validateStoreCoupon(code, Number(subtotal) || 0);

      if (!result.valid || !result.coupon) {
        return NextResponse.json(
          { error: result.error || 'Invalid or expired coupon code' },
          { status: 400 }
        );
      }

      return NextResponse.json({
        coupon: {
          code: result.coupon.code,
          discount_type: result.coupon.discount_type,
          discount_value: result.coupon.discount_value,
          min_order: result.coupon.min_order,
        },
        discountAmount: result.discountAmount,
      });
    } catch {
      return NextResponse.json({ error: 'Server error validating coupon' }, { status: 500 });
    }
  }

  // 2. Add Customer Query
  if (action === 'queries') {
    try {
      const body = await req.json();
      if (!body?.name || !body?.phone || !body?.message) {
        return NextResponse.json(
          { error: 'Name, phone number, and message are required' },
          { status: 400 }
        );
      }
      const query = await addCustomerQuery({
        name: body.name,
        phone: body.phone,
        email: body.email || '',
        type: body.type || 'Product Inquiry',
        message: body.message,
      });
      return NextResponse.json({ success: true, query });
    } catch {
      return NextResponse.json({ error: 'Failed to submit inquiry' }, { status: 500 });
    }
  }

  // 3. Add Review
  if (action === 'reviews') {
    if (!verifyAdminSession(req)) {
      return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
    }
    try {
      const body = await req.json();
      if (!body?.customer_name || !body?.comment) {
        return NextResponse.json(
          { error: 'Please provide your name and review comment' },
          { status: 400 }
        );
      }
      const review = await addProductReview({
        product_id: body.product_id,
        product_slug: body.product_slug,
        product_name: body.product_name || 'Vishnu Home Product',
        customer_name: body.customer_name,
        city: body.city || 'India',
        rating: Number(body.rating) || 5,
        comment: body.comment,
      });
      return NextResponse.json({ success: true, review });
    } catch {
      return NextResponse.json({ error: 'Failed to submit review' }, { status: 500 });
    }
  }

  // 4. Update Settings (Admin only)
  if (action === 'settings') {
    if (!verifyAdminSession(req)) {
      return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
    }
    try {
      const body = await req.json();
      const settings = await updateStoreConfig(body);
      return NextResponse.json({ success: true, settings });
    } catch (err: any) {
      return NextResponse.json({ error: err.message || 'Failed to save settings' }, { status: 500 });
    }
  }

  // 5. Customer Registration: POST /api/store/auth-register
  if (action === 'auth-register') {
    try {
      const { email, password, name, phone } = await req.json();
      const result = await registerUserWithPassword({
        email: email || '',
        password: password || '',
        name: name || '',
        phone,
      });
      if (!result.user) {
        return NextResponse.json({ error: result.error }, { status: result.status || 400 });
      }
      const token = signSessionToken({
        id: result.user.id,
        email: result.user.email,
        name: result.user.name,
        phone: result.user.phone,
        role: 'customer',
      });
      const res = NextResponse.json({
        user: {
          id: result.user.id,
          email: result.user.email,
          name: result.user.name,
          phone: result.user.phone,
        },
        token,
      });
      res.cookies.set(CUSTOMER_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 14,
      });
      return res;
    } catch {
      return NextResponse.json({ error: 'Registration failed' }, { status: 500 });
    }
  }

  // 6. Customer Login: POST /api/store/auth-login
  if (action === 'auth-login') {
    try {
      const { email, password } = await req.json();
      const result = await authenticateUserWithPassword({
        email: email || '',
        password: password || '',
      });
      if (!result.user) {
        return NextResponse.json({ error: result.error }, { status: result.status || 401 });
      }
      const token = signSessionToken({
        id: result.user.id,
        email: result.user.email,
        name: result.user.name,
        phone: result.user.phone,
        role: 'customer',
      });
      const res = NextResponse.json({
        user: {
          id: result.user.id,
          email: result.user.email,
          name: result.user.name,
          phone: result.user.phone,
        },
        token,
      });
      res.cookies.set(CUSTOMER_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 14,
      });
      return res;
    } catch {
      return NextResponse.json({ error: 'Sign-in failed' }, { status: 500 });
    }
  }

  // 7. Customer Google/Gmail Sign-In: POST /api/store/auth-google
  if (action === 'auth-google') {
    try {
      const { email, name } = await req.json();
      const result = await upsertGoogleUser({ email: email || '', name });
      if (!result.user) {
        return NextResponse.json({ error: result.error || 'Invalid email' }, { status: 400 });
      }
      const token = signSessionToken({
        id: result.user.id,
        email: result.user.email,
        name: result.user.name,
        phone: result.user.phone,
        role: 'customer',
      });
      const res = NextResponse.json({
        user: {
          id: result.user.id,
          email: result.user.email,
          name: result.user.name,
          phone: result.user.phone,
        },
        token,
      });
      res.cookies.set(CUSTOMER_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 14,
      });
      return res;
    } catch {
      return NextResponse.json({ error: 'Google sign-in failed' }, { status: 500 });
    }
  }

  // 8. Customer Logout: POST /api/store/auth-logout
  if (action === 'auth-logout') {
    const res = NextResponse.json({ success: true });
    res.cookies.delete(CUSTOMER_COOKIE_NAME);
    return res;
  }

  return NextResponse.json({ error: 'Not found' }, { status: 404 });
}

export async function PATCH(
  req: Request,
  { params }: { params: { slug: string[] } }
) {
  const action = params.slug?.[0] || '';

  if (action === 'profile') {
    const session = verifyCustomerSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    try {
      const { name, phone } = await req.json();
      const updated = await updateUserProfileInStore({
        email: session.email,
        name,
        phone,
      });
      return NextResponse.json({
        success: true,
        user: updated
          ? { id: updated.id, email: updated.email, name: updated.name, phone: updated.phone }
          : null,
      });
    } catch {
      return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
    }
  }

  if (action === 'queries') {
    if (!verifyAdminSession(req)) {
      return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
    }
    try {
      const { id, status, reply } = await req.json();
      if (!id || !status) {
        return NextResponse.json({ error: 'Query ID and status are required' }, { status: 400 });
      }
      const queries = await updateCustomerQueryStatus(id, status, reply);
      return NextResponse.json({ success: true, queries });
    } catch {
      return NextResponse.json({ error: 'Failed to update query' }, { status: 500 });
    }
  }

  if (action === 'reviews') {
    if (!verifyAdminSession(req)) {
      return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
    }
    try {
      const { id } = await req.json();
      if (!id) {
        return NextResponse.json({ error: 'Review ID is required' }, { status: 400 });
      }
      const reviews = await toggleReviewApproval(id);
      return NextResponse.json({ success: true, reviews });
    } catch {
      return NextResponse.json({ error: 'Failed to update review' }, { status: 500 });
    }
  }

  return NextResponse.json({ error: 'Not found' }, { status: 404 });
}

export async function DELETE(
  req: Request,
  { params }: { params: { slug: string[] } }
) {
  const action = params.slug?.[0] || '';

  if (action === 'reviews') {
    if (!verifyAdminSession(req)) {
      return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
    }
    try {
      const { searchParams } = new URL(req.url);
      const id = searchParams.get('id');
      if (!id) {
        return NextResponse.json({ error: 'Review ID is required' }, { status: 400 });
      }
      const reviews = await deleteReviewById(id);
      return NextResponse.json({ success: true, reviews });
    } catch {
      return NextResponse.json({ error: 'Failed to delete review' }, { status: 500 });
    }
  }

  return NextResponse.json({ error: 'Not found' }, { status: 404 });
}

