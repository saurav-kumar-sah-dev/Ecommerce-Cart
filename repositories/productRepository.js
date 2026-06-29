const { Product } = require('../models');

class ProductRepository {
  async findById(productId) {
    return Product.findByPk(productId);
  }

  async findActiveById(productId) {
    return Product.findOne({
      where: { id: productId, isActive: true },
    });
  }
}

module.exports = new ProductRepository();