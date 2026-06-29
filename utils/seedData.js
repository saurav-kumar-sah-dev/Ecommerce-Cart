require('dotenv').config();
const sequelize = require('../config/database');
const { User, Product } = require('../models');
const bcrypt = require('bcryptjs');

const seedData = async () => {
  try {
    await sequelize.authenticate();
    await sequelize.sync({ force: true });
    console.log('Database synced (tables recreated).');

    // Create test users
    const users = await User.bulkCreate([
      { name: 'Alice Johnson', email: 'alice@example.com', password: await bcrypt.hash('password123', 12) },
      { name: 'Bob Smith', email: 'bob@example.com', password: await bcrypt.hash('password123', 12) },
    ]);
    console.log(`Created ${users.length} users.`);

    // Create products
    const products = await Product.bulkCreate([
      { name: 'iPhone 15 Pro', description: 'Latest Apple smartphone', price: 999.99, stock: 10, isActive: true },
      { name: 'Samsung Galaxy S24', description: 'Samsung flagship phone', price: 849.99, stock: 15, isActive: true },
      { name: 'MacBook Pro 16"', description: 'Apple laptop for professionals', price: 2499.00, stock: 5, isActive: true },
      { name: 'Sony WH-1000XM5', description: 'Noise cancelling headphones', price: 349.99, stock: 20, isActive: true },
      { name: 'iPad Air', description: 'Apple tablet', price: 599.99, stock: 8, isActive: true },
      { name: 'Discontinued Product', description: 'This product is no longer available', price: 99.99, stock: 3, isActive: false },
      { name: 'Out of Stock Item', description: 'Currently out of stock', price: 149.99, stock: 0, isActive: true },
    ]);
    console.log(`Created ${products.length} products.`);

    console.log('\n✅ Seed data created successfully!');
    console.log('\nTest credentials:');
    console.log('  Email: alice@example.com | Password: password123');
    console.log('  Email: bob@example.com   | Password: password123');

    process.exit(0);
  } catch (error) {
    console.error('❌ Seed failed:', error);
    process.exit(1);
  }
};

seedData();