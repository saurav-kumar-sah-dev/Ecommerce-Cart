const { CartItem, Product } = require('../models');
const sequelize = require('../config/database');

class CartRepository {
  async findCartItem(userId, productId, options = {}) {
    return CartItem.findOne({
      where: { userId, productId },
      ...options,
    });
  }

  async findAllCartItems(userId) {
    return CartItem.findAll({
      where: { userId },
      include: [
        {
          model: Product,
          as: 'product',
          attributes: ['id', 'name', 'description', 'price', 'stock', 'isActive'],
        },
      ],
      order: [['created_at', 'ASC']],
    });
  }

  async createCartItem(userId, productId, quantity, options = {}) {
    return CartItem.create({ userId, productId, quantity }, options);
  }

  async updateCartItemQuantity(cartItem, quantity, options = {}) {
    cartItem.quantity = quantity;
    return cartItem.save(options);
  }

  async deleteCartItem(cartItem) {
    return cartItem.destroy();
  }

  async deleteAllCartItems(userId) {
    return CartItem.destroy({ where: { userId } });
  }

  async getTransaction() {
    return sequelize.transaction();
  }
}

module.exports = new CartRepository();