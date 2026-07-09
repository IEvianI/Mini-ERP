import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

// Base Postgres embarquée (PGlite) en mémoire pour isoler les tests
// (à définir avant d'importer l'app)
delete process.env.DATABASE_URL;
process.env.PGLITE_MEMORY = '1';
const { default: app } = await import('../src/app.js');

let categoryId;
let supplierId;
let productId;

before(async () => {
  const category = await request(app).post('/api/categories').send({ name: 'Test catégorie' });
  categoryId = category.body.id;

  const supplier = await request(app)
    .post('/api/suppliers')
    .send({ name: 'Test fournisseur', email: 'test@fournisseur.fr' });
  supplierId = supplier.body.id;
});

describe('API produits', () => {
  it('crée un produit', async () => {
    const res = await request(app).post('/api/products').send({
      sku: 'TST-0001',
      name: 'Produit de test',
      category_id: categoryId,
      supplier_id: supplierId,
      purchase_price: 10,
      sale_price: 20,
      quantity: 30,
      alert_threshold: 5,
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.sku, 'TST-0001');
    assert.equal(res.body.category_name, 'Test catégorie');
    productId = res.body.id;
  });

  it('refuse un produit sans nom', async () => {
    const res = await request(app).post('/api/products').send({ sku: 'TST-0002' });
    assert.equal(res.status, 400);
  });

  it('refuse un SKU en doublon', async () => {
    const res = await request(app).post('/api/products').send({
      sku: 'TST-0001',
      name: 'Doublon',
    });
    assert.equal(res.status, 409);
  });

  it('liste et filtre les produits', async () => {
    const res = await request(app).get('/api/products?search=TST-0001');
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].name, 'Produit de test');
  });

  it('modifie un produit', async () => {
    const res = await request(app)
      .put(`/api/products/${productId}`)
      .send({ sale_price: 25 });
    assert.equal(res.status, 200);
    assert.equal(res.body.sale_price, 25);
  });
});

describe('API mouvements', () => {
  it('une entrée augmente le stock', async () => {
    const res = await request(app).post('/api/movements').send({
      product_id: productId,
      type: 'IN',
      quantity: 10,
      reason: 'Test entrée',
    });
    assert.equal(res.status, 201);

    const product = await request(app).get(`/api/products/${productId}`);
    assert.equal(product.body.quantity, 40);
  });

  it('une sortie diminue le stock', async () => {
    const res = await request(app).post('/api/movements').send({
      product_id: productId,
      type: 'OUT',
      quantity: 15,
    });
    assert.equal(res.status, 201);

    const product = await request(app).get(`/api/products/${productId}`);
    assert.equal(product.body.quantity, 25);
  });

  it('refuse une sortie supérieure au stock disponible', async () => {
    const res = await request(app).post('/api/movements').send({
      product_id: productId,
      type: 'OUT',
      quantity: 9999,
    });
    assert.equal(res.status, 400);
    assert.match(res.body.error, /Stock insuffisant/);
  });

  it('refuse un type de mouvement invalide', async () => {
    const res = await request(app).post('/api/movements').send({
      product_id: productId,
      type: 'FOO',
      quantity: 1,
    });
    assert.equal(res.status, 400);
  });
});

describe('API commandes fournisseurs', () => {
  let orderId;

  it('crée une commande en attente', async () => {
    const res = await request(app).post('/api/orders').send({
      supplier_id: supplierId,
      lines: [{ product_id: productId, quantity: 12, unit_price: 9.5 }],
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.status, 'PENDING');
    assert.match(res.body.reference, /^CMD-\d{4}-\d{4}$/);
    assert.equal(res.body.total, 114);
    orderId = res.body.id;
  });

  it('refuse une commande sans ligne', async () => {
    const res = await request(app).post('/api/orders').send({
      supplier_id: supplierId,
      lines: [],
    });
    assert.equal(res.status, 400);
  });

  it('la réception met à jour le stock et crée un mouvement', async () => {
    const before = await request(app).get(`/api/products/${productId}`);

    const res = await request(app).post(`/api/orders/${orderId}/receive`);
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'RECEIVED');
    assert.ok(res.body.received_at);

    const after = await request(app).get(`/api/products/${productId}`);
    assert.equal(after.body.quantity, before.body.quantity + 12);

    const movements = await request(app).get(`/api/movements?product_id=${productId}&type=IN`);
    assert.ok(movements.body[0].reason.includes(res.body.reference));
  });

  it('refuse de réceptionner une commande déjà reçue', async () => {
    const res = await request(app).post(`/api/orders/${orderId}/receive`);
    assert.equal(res.status, 400);
  });

  it("refuse d'annuler une commande reçue", async () => {
    const res = await request(app).post(`/api/orders/${orderId}/cancel`);
    assert.equal(res.status, 400);
  });
});

describe('API statistiques', () => {
  it('retourne les indicateurs du dashboard', async () => {
    const res = await request(app).get('/api/stats');
    assert.equal(res.status, 200);
    assert.ok(res.body.product_count > 0);
    assert.ok(res.body.stock_value > 0);
    assert.ok(Array.isArray(res.body.low_stock));
    assert.ok(Array.isArray(res.body.movements_by_day));
  });
});
