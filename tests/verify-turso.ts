import fs from 'fs';

// Load .env.local
const envContent = fs.readFileSync('.env.local', 'utf8');
envContent.split('\n').forEach((line) => {
  const [k, ...v] = line.trim().split('=');
  if (k && !k.startsWith('#')) {
    process.env[k.trim()] = v.join('=').trim();
  }
});

import {
  createOrderInStore,
  getAllAdminOrders,
  updateOrderInStore,
  archiveOrderInStore,
} from '../src/lib/ordersStore';
import {
  getAllProducts,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../src/lib/productsStore';
import { getAllCoupons, getStoreConfig, updateStoreConfig } from '../src/lib/storeData';
import { ensureTursoSchema, executeTursoQuery, isTursoConfigured } from '../src/lib/tursoDb';

async function testTursoIntegration() {
  console.log('1. Checking Turso configured status & auto-migrating schema...');
  if (!isTursoConfigured()) {
    throw new Error('Turso is not configured in process.env');
  }
  await ensureTursoSchema();
  const tables = await executeTursoQuery(
    "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;"
  );
  console.log('   ✓ Turso tables:', tables.map((t: any) => t.name));

  // Orders lifecycle in Turso
  const testId = `VHP-TURSO-${Date.now().toString().slice(-5)}`;
  console.log(`2. Testing Order CRUD in Turso (${testId})...`);
  const created = await createOrderInStore({
    id: testId,
    order_number: testId,
    shipping_name: 'Praveen Shenoy',
    shipping_email: 'praveen.shenoy@gmail.com',
    shipping_phone: '9845011223',
    items: [
      {
        product_id: '1',
        slug: 'avakaya-mango-pickle',
        name: 'Avakaya Mango Pickle',
        size: '500g',
        qty: 2,
        unit_price: 180,
      },
    ],
    subtotal: 360,
    delivery_fee: 50,
    total: 410,
    payment_status: 'paid',
    status: 'confirmed',
  });
  await updateOrderInStore(testId, { status: 'packed', tracking_awb: 'DLV-TEST-991' });
  await archiveOrderInStore(testId);
  const orderRows = await executeTursoQuery(
    'SELECT id, status, tracking_awb, is_archived FROM orders WHERE id = ?;',
    [testId]
  );
  if (
    orderRows.length === 0 ||
    orderRows[0].status !== 'packed' ||
    orderRows[0].tracking_awb !== 'DLV-TEST-991' ||
    Number(orderRows[0].is_archived) !== 1
  ) {
    throw new Error(`Order update/archive did not persist to Turso: ${JSON.stringify(orderRows)}`);
  }
  await executeTursoQuery('DELETE FROM orders WHERE id = ?;', [testId]);
  console.log('   ✓ Order create -> update -> archive -> cleanup verified in Turso:', created.id);

  // Products lifecycle in Turso
  console.log('3. Testing Product Catalog CRUD in Turso...');
  const catalog = await getAllProducts();
  if (catalog.length === 0) throw new Error('Expected seeded catalog in Turso');
  const testProd = await createProduct({
    id: `prod-turso-${Date.now().toString().slice(-4)}`,
    name: 'Turso Test Spice Mix',
    category: 'Masalas',
  });
  await updateProduct(testProd.id, { badge: 'BESTSELLER' });
  const prodRows = await executeTursoQuery(
    'SELECT id, name, badge FROM products WHERE id = ?;',
    [testProd.id]
  );
  if (prodRows.length === 0 || prodRows[0].badge !== 'BESTSELLER') {
    throw new Error(`Product update did not persist to Turso: ${JSON.stringify(prodRows)}`);
  }
  await deleteProduct(testProd.id);
  console.log(`   ✓ Product catalog (${catalog.length} items) & CRUD verified in Turso`);

  // Store KV lifecycle in Turso
  console.log('4. Testing Store Settings & Coupons KV in Turso...');
  const coupons = await getAllCoupons();
  const cfg = await getStoreConfig();
  await updateStoreConfig({ storeName: cfg.storeName });
  const kvRows = await executeTursoQuery("SELECT key FROM store_kv WHERE key = 'settings';");
  if (kvRows.length === 0 || coupons.length === 0) {
    throw new Error('Store KV persistence failed in Turso');
  }
  console.log('   ✓ Store KV (coupons + settings) persisted to Turso');

  // Verify admin read
  await getAllAdminOrders();
  console.log('\n🎉 ALL TURSO PERSISTENCE CHECKS PASSED!');
}

testTursoIntegration().catch((err) => {
  console.error(err);
  process.exit(1);
});
