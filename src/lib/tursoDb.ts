/**
 * Turso Database Client (LibSQL over HTTP Pipeline)
 *
 * Benefits for Vishnu Home Products (100% Free, Zero Credit Card Required):
 * 1. 1,000,000,000 (1 Billion) row reads / month & 25M writes / month FREE.
 * 2. Never pauses after inactivity (unlike Supabase).
 * 3. Zero connection pooling bottlenecks (communicates over HTTP/HTTPS pipelines).
 * 4. Zero npm dependencies (uses native fetch).
 */

declare global {
  var __vishnu_turso_schema_promise: Promise<void> | undefined;
  var __vishnu_turso_schema_ready: boolean | undefined;
}

function getTursoConfig() {
  const url = process.env.TURSO_DATABASE_URL || '';
  const token = process.env.TURSO_AUTH_TOKEN || '';
  return { url, token };
}

export function isTursoConfigured(): boolean {
  const { url, token } = getTursoConfig();
  return (
    Boolean(url) &&
    !url.includes('placeholder') &&
    Boolean(token) &&
    !token.includes('placeholder')
  );
}

function toLibSqlArg(arg: any) {
  if (arg === null || arg === undefined) return { type: 'null' };
  if (typeof arg === 'number') {
    return Number.isInteger(arg)
      ? { type: 'integer', value: String(arg) }
      : { type: 'float', value: arg };
  }
  if (typeof arg === 'boolean') return { type: 'integer', value: arg ? '1' : '0' };
  return { type: 'text', value: String(arg) };
}

function mapPipelineRows(resultObj: any): Record<string, any>[] {
  if (!resultObj) return [];
  const columns: string[] = resultObj.cols?.map((c: any) => c.name) || [];
  const rows: any[] = resultObj.rows || [];
  return rows.map((row: any[]) => {
    const rowObj: Record<string, any> = {};
    columns.forEach((col, idx) => {
      rowObj[col] = row[idx]?.value ?? null;
    });
    return rowObj;
  });
}

/**
 * Execute multiple SQL statements in a single Turso HTTP pipeline round-trip.
 */
export async function executeTursoBatch(
  statements: Array<{ sql: string; args?: any[] }>
): Promise<Array<Record<string, any>[]>> {
  const { url: TURSO_URL, token: TURSO_AUTH_TOKEN } = getTursoConfig();
  if (!isTursoConfigured()) {
    throw new Error('Turso is not configured');
  }

  const httpUrl =
    TURSO_URL.replace('libsql://', 'https://').replace(/\/$/, '') + '/v2/pipeline';

  const body = {
    requests: [
      ...statements.map((stmt) => ({
        type: 'execute',
        stmt: {
          sql: stmt.sql,
          args: (stmt.args || []).map(toLibSqlArg),
        },
      })),
      { type: 'close' },
    ],
  };

  const response = await fetch(httpUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TURSO_AUTH_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    cache: 'no-store',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Turso HTTP Error (${response.status}): ${errorText}`);
  }

  const json = await response.json();
  const results = Array.isArray(json.results) ? json.results : [];

  return statements.map((_, idx) => {
    const res = results[idx];
    if (res?.type === 'error') {
      throw new Error(`Turso Query Error: ${res.error?.message}`);
    }
    return mapPipelineRows(res?.response?.result);
  });
}

/**
 * Execute raw SQL query against Turso LibSQL HTTP API.
 */
export async function executeTursoQuery(sql: string, args: any[] = []): Promise<any[]> {
  const [rows] = await executeTursoBatch([{ sql, args }]);
  return rows || [];
}

const ORDERS_EXTRA_COLUMNS: Array<[string, string]> = [
  ['user_id', 'TEXT'],
  ['updated_at', 'TEXT'],
  ['expected_delivery', 'TEXT'],
  ['admin_notes', 'TEXT'],
  ['is_seen', 'INTEGER DEFAULT 0'],
  ['is_archived', 'INTEGER DEFAULT 0'],
  ['delhivery_details', 'TEXT'],
];

const PRODUCTS_EXTRA_COLUMNS: Array<[string, string]> = [
  ['ingredients', 'TEXT'],
  ['storage', 'TEXT'],
  ['brand', 'TEXT'],
  ['emoji', 'TEXT'],
  ['images', 'TEXT'],
  ['tiered_price_type', 'TEXT'],
  ['tiered_price_slabs', 'TEXT'],
  ['badge', 'TEXT'],
  ['is_featured', 'INTEGER DEFAULT 0'],
  ['in_stock', 'INTEGER DEFAULT 1'],
  ['sort_order', 'INTEGER DEFAULT 99'],
  ['rating', 'REAL DEFAULT 4.9'],
  ['review_count', 'INTEGER DEFAULT 15'],
  ['updated_at', 'TEXT'],
];

async function runSchemaSync(): Promise<void> {
  // 1. Create base tables if missing
  await executeTursoBatch([
    {
      sql: `CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        order_number TEXT,
        user_id TEXT,
        created_at TEXT,
        updated_at TEXT,
        shipping_name TEXT,
        shipping_phone TEXT,
        shipping_email TEXT,
        shipping_address TEXT,
        items TEXT,
        subtotal REAL,
        delivery_fee REAL,
        discount REAL,
        total REAL,
        coupon_code TEXT,
        status TEXT,
        payment_status TEXT,
        payment_method TEXT,
        razorpay_order_id TEXT,
        razorpay_payment_id TEXT,
        razorpay_signature TEXT,
        delivery_type TEXT,
        courier_partner TEXT,
        tracking_awb TEXT,
        expected_delivery TEXT,
        admin_notes TEXT,
        is_seen INTEGER DEFAULT 0,
        is_archived INTEGER DEFAULT 0,
        delhivery_details TEXT
      );`,
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        name TEXT,
        slug TEXT UNIQUE,
        category TEXT,
        description TEXT,
        ingredients TEXT,
        storage TEXT,
        brand TEXT,
        emoji TEXT,
        images TEXT,
        sizes TEXT,
        tiered_price_type TEXT,
        tiered_price_slabs TEXT,
        badge TEXT,
        is_featured INTEGER DEFAULT 0,
        in_stock INTEGER DEFAULT 1,
        sort_order INTEGER DEFAULT 99,
        rating REAL DEFAULT 4.9,
        review_count INTEGER DEFAULT 15,
        is_active INTEGER DEFAULT 1,
        created_at TEXT,
        updated_at TEXT
      );`,
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS store_kv (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT
      );`,
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        name TEXT,
        phone TEXT,
        password_hash TEXT,
        auth_provider TEXT DEFAULT 'password',
        created_at TEXT,
        updated_at TEXT
      );`,
    },
  ]);

  const pragmaResults = await executeTursoBatch([
    { sql: `PRAGMA table_info(orders);` },
    { sql: `PRAGMA table_info(products);` },
  ]);

  const orderCols = new Set((pragmaResults[0] || []).map((r: any) => String(r.name)));
  const productCols = new Set((pragmaResults[1] || []).map((r: any) => String(r.name)));

  const alterStatements: Array<{ sql: string }> = [];
  for (const [col, def] of ORDERS_EXTRA_COLUMNS) {
    if (!orderCols.has(col)) {
      alterStatements.push({ sql: `ALTER TABLE orders ADD COLUMN ${col} ${def};` });
    }
  }
  for (const [col, def] of PRODUCTS_EXTRA_COLUMNS) {
    if (!productCols.has(col)) {
      alterStatements.push({ sql: `ALTER TABLE products ADD COLUMN ${col} ${def};` });
    }
  }

  if (alterStatements.length > 0) {
    await executeTursoBatch(alterStatements);
  }
}

/**
 * Ensures Turso schema (orders, products, store_kv + all required columns) exists.
 * Runs at most once per server instance lifecycle.
 */
export async function ensureTursoSchema(): Promise<boolean> {
  if (!isTursoConfigured()) return false;
  if (global.__vishnu_turso_schema_ready) return true;

  if (!global.__vishnu_turso_schema_promise) {
    global.__vishnu_turso_schema_promise = runSchemaSync()
      .then(() => {
        global.__vishnu_turso_schema_ready = true;
      })
      .catch((err) => {
        global.__vishnu_turso_schema_promise = undefined;
        throw err;
      });
  }

  await global.__vishnu_turso_schema_promise;
  return true;
}
