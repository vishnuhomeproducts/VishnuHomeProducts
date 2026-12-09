import { NextResponse } from 'next/server';
import { verifyAdminSession } from '@/lib/authSession';

const jsonContent = (schema: Record<string, any>, example?: any) => ({
  'application/json': {
    schema,
    ...(example !== undefined ? { example } : {}),
  },
});

const adminSecurity = [{ BearerAuth: [] }, { AdminCookie: [] }];
const customerSecurity = [{ BearerAuth: [] }, { CustomerCookie: [] }];

export async function GET(req: Request) {
  if (!verifyAdminSession(req)) {
    return NextResponse.json(
      { error: 'Admin authentication required' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const url = new URL(req.url);
  const origin = `${url.protocol}//${url.host}`;

  const spec = {
    openapi: '3.0.3',
    info: {
      title: 'Vishnu Home Products — Storefront & Admin API',
      version: '1.0.0',
      description:
        'Live Next.js backend REST API for Vishnu Home Products (Turso LibSQL, Cloudinary, Razorpay, Delhivery). Use the Auth panel above Swagger UI or click Authorize with a Bearer token returned from login endpoints.',
    },
    servers: [
      {
        url: origin,
        description: 'Current active server',
      },
    ],
    tags: [
      { name: 'Auth', description: 'Admin PIN & Customer session authentication' },
      { name: 'Products', description: 'Public 181-item catalog, Google Shopping feed & Admin CRUD' },
      { name: 'Orders', description: 'Checkout creation, tracking & Admin order management' },
      { name: 'Storefront', description: 'Health check, coupons, settings, reviews & support queries' },
      { name: 'Admin', description: 'Admin KPIs, CRM, live carts, coupons, Cloudinary uploads & reconciliation' },
      { name: 'Shipping (Delhivery)', description: 'Pincode serviceability, rate calculation, labels & webhook' },
      { name: 'Payments (Razorpay)', description: 'Payment order creation and HMAC signature verification' },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'HMAC-Token',
          description:
            'Paste the `token` returned by POST /api/admin/auth or POST /api/store/auth-login.',
        },
        AdminCookie: {
          type: 'apiKey',
          in: 'cookie',
          name: 'vh_admin_session',
          description: 'HttpOnly cookie automatically set on POST /api/admin/auth.',
        },
        CustomerCookie: {
          type: 'apiKey',
          in: 'cookie',
          name: 'vh_customer_session',
          description: 'HttpOnly cookie automatically set on POST /api/store/auth-login or auth-register.',
        },
      },
      schemas: {
        ProductSize: {
          type: 'object',
          properties: {
            label: { type: 'string', example: '300g' },
            price: { type: 'number', example: 120 },
            mrp: { type: 'number', example: 145 },
          },
        },
        Product: {
          type: 'object',
          properties: {
            id: { type: 'string', example: 'prod-1' },
            name: { type: 'string', example: 'Vishnu Homemade Tomato Thokku' },
            slug: { type: 'string', example: 'tomato-thokku' },
            category: { type: 'string', example: 'Pickles & Thokkus' },
            description: { type: 'string' },
            ingredients: { type: 'string' },
            storage: { type: 'string' },
            emoji: { type: 'string', example: '🍅' },
            images: { type: 'array', items: { type: 'string' } },
            sizes: { type: 'array', items: { $ref: '#/components/schemas/ProductSize' } },
            badge: { type: 'string', nullable: true },
            in_stock: { type: 'boolean', example: true },
          },
        },
      },
    },
    paths: {
      // ================= AUTH =================
      '/api/admin/auth': {
        get: {
          tags: ['Auth'],
          summary: 'Check admin session status',
          security: adminSecurity,
          responses: {
            '200': {
              description: 'Authentication state',
              content: jsonContent({
                type: 'object',
                properties: { authenticated: { type: 'boolean' } },
              }),
            },
          },
        },
        post: {
          tags: ['Auth'],
          summary: 'Admin login with Security PIN',
          description:
            'Verifies the admin security PIN, sets the `vh_admin_session` HttpOnly cookie, and returns a Bearer `token`.',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['pin'],
                properties: { pin: { type: 'string' } },
              },
              { pin: '8888' }
            ),
          },
          responses: {
            '200': { description: 'Authenticated with cookie and Bearer token' },
            '401': { description: 'Invalid security PIN' },
          },
        },
        delete: {
          tags: ['Auth'],
          summary: 'Admin logout',
          responses: { '200': { description: 'Session cookie cleared' } },
        },
      },
      '/api/store/auth-session': {
        get: {
          tags: ['Auth'],
          summary: 'Get current logged-in customer profile',
          security: customerSecurity,
          responses: { '200': { description: 'Current user or null' } },
        },
      },
      '/api/store/auth-register': {
        post: {
          tags: ['Auth'],
          summary: 'Register new customer account',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' },
                  phone: { type: 'string' },
                },
              },
              {
                name: 'Ananya Rao',
                email: 'ananya@example.com',
                password: 'Password123!',
                phone: '9876543210',
              }
            ),
          },
          responses: {
            '200': { description: 'Customer registered and signed in' },
            '400': { description: 'Validation or duplicate account error' },
          },
        },
      },
      '/api/store/auth-login': {
        post: {
          tags: ['Auth'],
          summary: 'Customer login with email & password',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' },
                },
              },
              { email: 'ananya@example.com', password: 'Password123!' }
            ),
          },
          responses: {
            '200': { description: 'Signed in with cookie and Bearer token' },
            '401': { description: 'Invalid email or password' },
          },
        },
      },
      '/api/store/auth-google': {
        post: {
          tags: ['Auth'],
          summary: 'Customer Google/Gmail sign-in',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['email'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  name: { type: 'string' },
                },
              },
              { email: 'ananya@gmail.com', name: 'Ananya Rao' }
            ),
          },
          responses: { '200': { description: 'Signed in' } },
        },
      },
      '/api/store/auth-logout': {
        post: {
          tags: ['Auth'],
          summary: 'Customer logout',
          responses: { '200': { description: 'Logged out' } },
        },
      },
      '/api/store/profile': {
        patch: {
          tags: ['Auth'],
          summary: 'Update signed-in customer profile',
          security: customerSecurity,
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                properties: { name: { type: 'string' }, phone: { type: 'string' } },
              },
              { name: 'Ananya Rao', phone: '9876543210' }
            ),
          },
          responses: {
            '200': { description: 'Profile updated' },
            '401': { description: 'Authentication required' },
          },
        },
      },

      // ================= PRODUCTS =================
      '/api/products': {
        get: {
          tags: ['Products'],
          summary: 'List all storefront products (with optional category & search filter)',
          parameters: [
            {
              name: 'category',
              in: 'query',
              schema: { type: 'string', default: 'all' },
              description: 'Filter by category name (e.g. Pickles & Thokkus, Dry Fish, Snacks & Savouries)',
            },
            {
              name: 'q',
              in: 'query',
              schema: { type: 'string' },
              description: 'Search keyword in product name or description',
            },
          ],
          responses: {
            '200': {
              description: 'Array of products from Turso DB',
              content: jsonContent({
                type: 'object',
                properties: {
                  products: { type: 'array', items: { $ref: '#/components/schemas/Product' } },
                  cached: { type: 'boolean' },
                },
              }),
            },
          },
        },
      },
      '/api/google-shopping-feed': {
        get: {
          tags: ['Products'],
          summary: 'Google Merchant Center XML / JSON product feed',
          parameters: [
            {
              name: 'format',
              in: 'query',
              schema: { type: 'string', enum: ['xml', 'json'], default: 'json' },
            },
          ],
          responses: { '200': { description: 'Product feed XML or JSON' } },
        },
      },
      '/api/admin/products': {
        get: {
          tags: ['Products'],
          summary: 'Admin: List uncached products',
          security: adminSecurity,
          responses: {
            '200': { description: 'Full product catalog' },
            '401': { description: 'Admin auth required' },
          },
        },
        post: {
          tags: ['Products'],
          summary: 'Admin: Create a new product',
          security: adminSecurity,
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/Product' },
              {
                name: 'Mangalore Appemidi Pickle',
                category: 'Pickles & Thokkus',
                description: 'Aromatic wild baby mango pickle prepared in Mangalore.',
                emoji: '🥭',
                sizes: [{ label: '300g', price: 150, mrp: 175 }],
                in_stock: true,
              }
            ),
          },
          responses: { '200': { description: 'Product created' }, '401': { description: 'Admin auth required' } },
        },
        put: {
          tags: ['Products'],
          summary: 'Admin: Update an existing product by ID',
          security: adminSecurity,
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['id'],
                properties: {
                  id: { type: 'string' },
                  name: { type: 'string' },
                  in_stock: { type: 'boolean' },
                },
              },
              { id: 'prod-1', in_stock: true }
            ),
          },
          responses: { '200': { description: 'Product updated' }, '401': { description: 'Admin auth required' } },
        },
        delete: {
          tags: ['Products'],
          summary: 'Admin: Delete a product by ID',
          security: adminSecurity,
          parameters: [
            { name: 'id', in: 'query', required: true, schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'Product deleted' }, '401': { description: 'Admin auth required' } },
        },
      },
      '/api/admin/products/bulk': {
        post: {
          tags: ['Products'],
          summary: 'Admin: Bulk upsert products array',
          security: adminSecurity,
          requestBody: {
            required: true,
            content: jsonContent({
              type: 'object',
              required: ['products'],
              properties: {
                products: { type: 'array', items: { $ref: '#/components/schemas/Product' } },
              },
            }),
          },
          responses: { '200': { description: 'Bulk import summary' } },
        },
      },
      '/api/admin/products/template': {
        get: {
          tags: ['Products'],
          summary: 'Admin: Download CSV product import template',
          security: adminSecurity,
          responses: { '200': { description: 'CSV file' } },
        },
      },

      // ================= ORDERS =================
      '/api/orders/create': {
        post: {
          tags: ['Orders'],
          summary: 'Create a new order with server-side price & coupon verification',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['items', 'shipping_name', 'shipping_phone', 'shipping_address'],
                properties: {
                  shipping_name: { type: 'string' },
                  shipping_phone: { type: 'string' },
                  shipping_email: { type: 'string' },
                  payment_method: { type: 'string', enum: ['razorpay', 'cod'] },
                  coupon_code: { type: 'string' },
                  items: { type: 'array', items: { type: 'object' } },
                  shipping_address: { type: 'object' },
                },
              },
              {
                shipping_name: 'Test Customer',
                shipping_phone: '9876543210',
                shipping_email: 'customer@example.com',
                payment_method: 'razorpay',
                items: [{ product_id: 'prod-1', size: '300g', qty: 1 }],
                shipping_address: {
                  line1: 'Kadri Road',
                  city: 'Mangaluru',
                  state: 'Karnataka',
                  pincode: '575002',
                },
              }
            ),
          },
          responses: { '200': { description: 'Order created' } },
        },
      },
      '/api/orders/track': {
        post: {
          tags: ['Orders'],
          summary: 'Track an order by Order ID, AWB, or phone/email',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                properties: { orderId: { type: 'string' }, contact: { type: 'string' } },
              },
              { orderId: 'VHP-', contact: '9876543210' }
            ),
          },
          responses: { '200': { description: 'Matched orders' }, '404': { description: 'Not found' } },
        },
      },
      '/api/orders/user': {
        get: {
          tags: ['Orders'],
          summary: 'Fetch orders for the signed-in customer',
          security: customerSecurity,
          parameters: [{ name: 'email', in: 'query', schema: { type: 'string' } }],
          responses: { '200': { description: 'User orders' }, '401': { description: 'Sign in required' } },
        },
      },
      '/api/orders/{id}': {
        get: {
          tags: ['Orders'],
          summary: 'Get single order details by ID or Order Number',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Order record' }, '404': { description: 'Order not found' } },
        },
      },
      '/api/admin/orders': {
        get: {
          tags: ['Orders'],
          summary: 'Admin: List filtered orders',
          security: adminSecurity,
          parameters: [
            { name: 'tab', in: 'query', schema: { type: 'string', enum: ['active', 'pending', 'archived'] } },
            { name: 'delivery', in: 'query', schema: { type: 'string', enum: ['all', 'local', 'courier'] } },
            { name: 'q', in: 'query', schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'Orders list' } },
        },
        post: {
          tags: ['Orders'],
          summary: 'Admin: Create manual order',
          security: adminSecurity,
          requestBody: { required: true, content: jsonContent({ type: 'object' }) },
          responses: { '200': { description: 'Order created' } },
        },
        patch: {
          tags: ['Orders'],
          summary: 'Admin: Update order status, AWB, courier, or notes',
          security: adminSecurity,
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['id'],
                properties: {
                  id: { type: 'string' },
                  status: { type: 'string' },
                  courier_partner: { type: 'string' },
                  tracking_awb: { type: 'string' },
                },
              },
              { id: 'ord-1', status: 'packed', courier_partner: 'Delhivery' }
            ),
          },
          responses: { '200': { description: 'Order updated' } },
        },
        delete: {
          tags: ['Orders'],
          summary: 'Admin: Move order to recycle bin',
          security: adminSecurity,
          parameters: [{ name: 'id', in: 'query', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Order archived' } },
        },
      },

      // ================= STOREFRONT =================
      '/api/store/health': {
        get: {
          tags: ['Storefront'],
          summary: 'Service & Turso database health check',
          responses: { '200': { description: 'OK status payload' } },
        },
      },
      '/api/store/coupons': {
        get: {
          tags: ['Storefront'],
          summary: 'List active storefront discount coupons',
          responses: { '200': { description: 'Active coupons list' } },
        },
      },
      '/api/store/coupons-validate': {
        post: {
          tags: ['Storefront'],
          summary: 'Validate coupon code against cart subtotal',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['code', 'subtotal'],
                properties: { code: { type: 'string' }, subtotal: { type: 'number' } },
              },
              { code: 'VISHNU10', subtotal: 500 }
            ),
          },
          responses: { '200': { description: 'Discount breakdown' }, '400': { description: 'Invalid coupon' } },
        },
      },
      '/api/store/settings': {
        get: {
          tags: ['Storefront'],
          summary: 'Get storefront shipping, policy & gateway settings',
          responses: { '200': { description: 'Settings object' } },
        },
        post: {
          tags: ['Storefront'],
          summary: 'Admin: Update storefront settings',
          security: adminSecurity,
          requestBody: { required: true, content: jsonContent({ type: 'object' }) },
          responses: { '200': { description: 'Saved settings' } },
        },
      },
      '/api/store/queries': {
        get: {
          tags: ['Storefront'],
          summary: 'List customer inquiries',
          responses: { '200': { description: 'Queries list' } },
        },
        post: {
          tags: ['Storefront'],
          summary: 'Submit customer inquiry from Contact page',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['name', 'phone', 'message'],
                properties: {
                  name: { type: 'string' },
                  phone: { type: 'string' },
                  email: { type: 'string' },
                  type: { type: 'string' },
                  message: { type: 'string' },
                },
              },
              { name: 'Kiran', phone: '9876543210', type: 'Product Inquiry', message: 'Fresh batch details?' }
            ),
          },
          responses: { '200': { description: 'Saved inquiry' } },
        },
        patch: {
          tags: ['Storefront'],
          summary: 'Admin: Update inquiry status/reply',
          security: adminSecurity,
          requestBody: { required: true, content: jsonContent({ type: 'object' }) },
          responses: { '200': { description: 'Updated inquiry' } },
        },
      },
      '/api/store/reviews': {
        get: {
          tags: ['Storefront'],
          summary: 'Admin: List product reviews',
          security: adminSecurity,
          parameters: [
            { name: 'slug', in: 'query', schema: { type: 'string' } },
            { name: 'all', in: 'query', schema: { type: 'boolean' } },
          ],
          responses: { '200': { description: 'Reviews list' } },
        },
        post: {
          tags: ['Storefront'],
          summary: 'Admin: Create customer review',
          security: adminSecurity,
          requestBody: { required: true, content: jsonContent({ type: 'object' }) },
          responses: { '200': { description: 'Review created' } },
        },
        patch: {
          tags: ['Storefront'],
          summary: 'Admin: Toggle review approval',
          security: adminSecurity,
          requestBody: { required: true, content: jsonContent({ type: 'object', properties: { id: { type: 'string' } } }) },
          responses: { '200': { description: 'Toggled review' } },
        },
        delete: {
          tags: ['Storefront'],
          summary: 'Admin: Delete review by ID',
          security: adminSecurity,
          parameters: [{ name: 'id', in: 'query', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Deleted review' } },
        },
      },

      // ================= ADMIN =================
      '/api/admin/stats': {
        get: {
          tags: ['Admin'],
          summary: 'Admin: Dashboard KPI stats',
          security: adminSecurity,
          responses: { '200': { description: 'Stats summary' } },
        },
      },
      '/api/admin/customers': {
        get: {
          tags: ['Admin'],
          summary: 'Admin: Customers CRM directory',
          security: adminSecurity,
          responses: { '200': { description: 'Customers list' } },
        },
      },
      '/api/admin/carts': {
        get: {
          tags: ['Admin'],
          summary: 'Admin: Live radar & abandoned carts',
          security: adminSecurity,
          responses: { '200': { description: 'Carts list' } },
        },
        post: {
          tags: ['Admin'],
          summary: 'Sync active storefront cart session',
          requestBody: { required: true, content: jsonContent({ type: 'object' }) },
          responses: { '200': { description: 'Cart synced' } },
        },
      },
      '/api/admin/coupons': {
        get: { tags: ['Admin'], summary: 'Admin: List all coupons', security: adminSecurity, responses: { '200': { description: 'Coupons' } } },
        post: { tags: ['Admin'], summary: 'Admin: Create or update coupon', security: adminSecurity, requestBody: { required: true, content: jsonContent({ type: 'object' }) }, responses: { '200': { description: 'Saved' } } },
        patch: { tags: ['Admin'], summary: 'Admin: Toggle coupon active state', security: adminSecurity, requestBody: { required: true, content: jsonContent({ type: 'object', properties: { code: { type: 'string' } } }) }, responses: { '200': { description: 'Toggled' } } },
        delete: { tags: ['Admin'], summary: 'Admin: Delete coupon', security: adminSecurity, parameters: [{ name: 'code', in: 'query', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Deleted' } } },
      },
      '/api/admin/reconcile': {
        post: {
          tags: ['Admin'],
          summary: 'Admin: Reconcile in-flight Razorpay checkouts',
          security: adminSecurity,
          requestBody: { content: jsonContent({ type: 'object', properties: { cart_id: { type: 'string' } } }) },
          responses: { '200': { description: 'Reconciliation report' } },
        },
      },
      '/api/admin/upload': {
        post: {
          tags: ['Admin'],
          summary: 'Admin: Upload product image (Cloudinary WebP auto-compression)',
          security: adminSecurity,
          requestBody: {
            required: true,
            content: {
              'multipart/form-data': {
                schema: {
                  type: 'object',
                  required: ['file'],
                  properties: { file: { type: 'string', format: 'binary' } },
                },
              },
            },
          },
          responses: { '200': { description: 'Uploaded image URL' } },
        },
      },
      '/api/admin/shipping': {
        get: {
          tags: ['Admin'],
          summary: 'Admin: Track Delhivery AWB',
          security: adminSecurity,
          parameters: [{ name: 'waybill', in: 'query', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Tracking payload' } },
        },
        post: {
          tags: ['Admin'],
          summary: 'Admin: Book Delhivery shipment or schedule pickup',
          security: adminSecurity,
          requestBody: { required: true, content: jsonContent({ type: 'object', properties: { action: { type: 'string', enum: ['book', 'pickup'] }, orderId: { type: 'string' } } }) },
          responses: { '200': { description: 'Booking or pickup response' } },
        },
      },

      // ================= DELHIVERY =================
      '/api/delhivery/shipping': {
        get: {
          tags: ['Shipping (Delhivery)'],
          summary: 'Check pincode serviceability',
          parameters: [{ name: 'pincode', in: 'query', required: true, schema: { type: 'string', example: '575002' } }],
          responses: { '200': { description: 'Serviceability result' } },
        },
        post: {
          tags: ['Shipping (Delhivery)'],
          summary: 'Calculate shipping rate',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['pincode'],
                properties: {
                  pincode: { type: 'string' },
                  subtotal: { type: 'number' },
                  weightGrams: { type: 'number' },
                  paymentMethod: { type: 'string', enum: ['razorpay', 'cod'] },
                },
              },
              { pincode: '560001', subtotal: 350, weightGrams: 600, paymentMethod: 'razorpay' }
            ),
          },
          responses: { '200': { description: 'Estimated shipping rate' } },
        },
      },
      '/api/delhivery/label': {
        get: {
          tags: ['Shipping (Delhivery)'],
          summary: 'Generate printable shipping label HTML',
          parameters: [{ name: 'orderId', in: 'query', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Printable HTML label' } },
        },
      },
      '/api/delhivery/webhook': {
        post: {
          tags: ['Shipping (Delhivery)'],
          summary: 'Delhivery tracking status webhook',
          requestBody: { required: true, content: jsonContent({ type: 'object' }) },
          responses: { '200': { description: 'Webhook processed' } },
        },
      },

      // ================= RAZORPAY =================
      '/api/razorpay/create-order': {
        post: {
          tags: ['Payments (Razorpay)'],
          summary: 'Create server-verified Razorpay checkout order',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['amount', 'items'],
                properties: {
                  amount: { type: 'number' },
                  currency: { type: 'string', default: 'INR' },
                  items: { type: 'array', items: { type: 'object' } },
                  shipping: { type: 'object' },
                  coupon_code: { type: 'string' },
                },
              },
              {
                amount: 120,
                currency: 'INR',
                items: [{ product_id: 'prod-1', size: '300g', qty: 1 }],
                shipping: { pincode: '575002' },
              }
            ),
          },
          responses: { '200': { description: 'Razorpay order ID and verified amount' } },
        },
      },
      '/api/razorpay/verify': {
        post: {
          tags: ['Payments (Razorpay)'],
          summary: 'Verify Razorpay HMAC payment signature',
          requestBody: {
            required: true,
            content: jsonContent({
              type: 'object',
              properties: {
                razorpay_order_id: { type: 'string' },
                razorpay_payment_id: { type: 'string' },
                razorpay_signature: { type: 'string' },
                order_id: { type: 'string' },
              },
            }),
          },
          responses: { '200': { description: 'Verified payment response' } },
        },
      },
    },
  };

  return NextResponse.json(spec, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
