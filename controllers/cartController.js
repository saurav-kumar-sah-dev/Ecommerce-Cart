const cartService = require('../services/cartService');

class CartController {
  async addToCart(req, res, next) {
    try {
      const userId = req.user.id;
      const { productId, quantity } = req.body;

      const result = await cartService.addToCart(userId, productId, quantity);

      res.status(200).json({
        success: true,
        message: result.message,
        data: result.cartItem,
      });
    } catch (error) {
      next(error);
    }
  }

  async getCart(req, res, next) {
    try {
      const userId = req.user.id;
      const cart = await cartService.getCart(userId);

      res.json({
        success: true,
        data: cart,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateCartItem(req, res, next) {
    try {
      const userId = req.user.id;
      const { productId } = req.params;
      const { quantity } = req.body;

      const result = await cartService.updateCartItem(userId, parseInt(productId), quantity);

      res.json({
        success: true,
        message: result.message,
        data: result.cartItem || result,
      });
    } catch (error) {
      next(error);
    }
  }

  async removeFromCart(req, res, next) {
    try {
      const userId = req.user.id;
      const { productId } = req.params;

      const result = await cartService.removeFromCart(userId, parseInt(productId));

      res.json({
        success: true,
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  }

  async clearCart(req, res, next) {
    try {
      const userId = req.user.id;
      const result = await cartService.clearCart(userId);

      res.json({
        success: true,
        message: result.message,
        data: { itemsRemoved: result.itemsRemoved },
      });
    } catch (error) {
      next(error);
    }
  }

  async validateCheckout(req, res, next) {
    try {
      const userId = req.user.id;
      const result = await cartService.validateCartForCheckout(userId);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new CartController();