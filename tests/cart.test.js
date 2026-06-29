const request = require('supertest');
const app = require('../src/app');
const sequelize = require('../src/config/database');
const { User, Product, CartItem } = require('../src/models');
const bcrypt = require('bcryptjs');

let token;
let userId;
let testProduct;

beforeAll(async () => {
  await sequelize.sync({ force: true });

  // Create test user
  const user = await User.create({
    name: 'Test User',
    email: 'test@example.com',
    password: 'password123',
  });
  userId = user.id;

  // Login to get token
  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'test@example.com', password: 'password123' });
  token = loginRes.body.data.token;

  // Create test products
  testProduct = await Product.create({
    name: 'Test Product',
    price: 29.99,
    stock: 5,
    isActive: true,
  });

  await Product.create({
    id: 100,
    name: 'Inactive Product',
    price: 19.99,
    stock: 10,
    isActive: false,
  });

  await Product.create({
    id: 101,
    name: 'Out of Stock Product',
    price: 39.99,
    stock: 0,
    isActive: true,
  });
});

afterAll(async () => {
  await sequelize.close();
});

beforeEach(async () => {
  await CartItem.destroy({ where: {} });
});

describe('POST /api/cart - Add to Cart', () => {
  test('should add product to cart', async () => {
    const res = await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: testProduct.id, quantity: 2 });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.quantity).toBe(2);
    expect(res.body.data.unitPrice).toBe(29.99);
  });

  test('should increase quantity when adding same product again', async () => {
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: testProduct.id, quantity: 2 });

    const res = await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: testProduct.id, quantity: 2 });

    expect(res.status).toBe(200);
    expect(res.body.data.quantity).toBe(4);
  });

  test('should reject when total quantity exceeds stock', async () => {
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: testProduct.id, quantity: 3 });

    const res = await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: testProduct.id, quantity: 4 });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('should reject inactive product', async () => {
    const res = await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: 100, quantity: 1 });

    expect(res.status).toBe(400);
  });

  test('should reject out of stock product', async () => {
    const res = await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: 101, quantity: 1 });

    expect(res.status).toBe(400);
  });

  test('should reject non-existent product', async () => {
    const res = await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: 9999, quantity: 1 });

    expect(res.status).toBe(404);
  });

  test('should reject without authentication', async () => {
    const res = await request(app)
      .post('/api/cart')
      .send({ productId: testProduct.id, quantity: 1 });

    expect(res.status).toBe(401);
  });

  test('should reject invalid quantity', async () => {
    const res = await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: testProduct.id, quantity: 0 });

    expect(res.status).toBe(400);
  });
});

describe('GET /api/cart - View Cart', () => {
  test('should return empty cart', async () => {
    const res = await request(app)
      .get('/api/cart')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(0);
    expect(res.body.data.summary.totalAmount).toBe(0);
  });

  test('should return cart with items and correct totals', async () => {
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: testProduct.id, quantity: 3 });

    const res = await request(app)
      .get('/api/cart')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].quantity).toBe(3);
    expect(res.body.data.items[0].subtotal).toBe(89.97);
    expect(res.body.data.summary.totalAmount).toBe(89.97);
  });
});

describe('PUT /api/cart/:productId - Update Quantity', () => {
  test('should update cart item quantity', async () => {
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: testProduct.id, quantity: 2 });

    const res = await request(app)
      .put(`/api/cart/${testProduct.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ quantity: 4 });

    expect(res.status).toBe(200);
    expect(res.body.data.quantity).toBe(4);
  });

  test('should remove item when quantity set to 0', async () => {
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: testProduct.id, quantity: 2 });

    const res = await request(app)
      .put(`/api/cart/${testProduct.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ quantity: 0 });

    expect(res.status).toBe(200);

    const cartRes = await request(app)
      .get('/api/cart')
      .set('Authorization', `Bearer ${token}`);

    expect(cartRes.body.data.items).toHaveLength(0);
  });

  test('should reject quantity exceeding stock', async () => {
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: testProduct.id, quantity: 2 });

    const res = await request(app)
      .put(`/api/cart/${testProduct.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ quantity: 100 });

    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/cart/:productId - Remove Item', () => {
  test('should remove item from cart', async () => {
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: testProduct.id, quantity: 2 });

    const res = await request(app)
      .delete(`/api/cart/${testProduct.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
  });

  test('should return 404 for non-existent cart item', async () => {
    const res = await request(app)
      .delete(`/api/cart/9999`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/cart - Clear Cart', () => {
  test('should clear all cart items', async () => {
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: testProduct.id, quantity: 2 });

    const res = await request(app)
      .delete('/api/cart')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);

    const cartRes = await request(app)
      .get('/api/cart')
      .set('Authorization', `Bearer ${token}`);

    expect(cartRes.body.data.items).toHaveLength(0);
  });
});