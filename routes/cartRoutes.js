const express = require('express');
const { body, param } = require('express-validator');
const cartController = require('../controllers/cartController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

// All cart routes require authentication
router.use(authenticate);

// Add to cart
router.post(
  '/',
  validate([
    body('productId')
      .isInt({ min: 1 })
      .withMessage('Product ID must be a positive integer.'),
    body('quantity')
      .isInt({ min: 1 })
      .withMessage('Quantity must be at least 1.'),
  ]),
  cartController.addToCart
);

// Get cart
router.get('/', cartController.getCart);

// Update cart item quantity
router.put(
  '/:productId',
  validate([
    param('productId')
      .isInt({ min: 1 })
      .withMessage('Product ID must be a positive integer.'),
    body('quantity')
      .isInt({ min: 0 })
      .withMessage('Quantity must be 0 or greater.'),
  ]),
  cartController.updateCartItem
);

// Remove item from cart
router.delete(
  '/:productId',
  validate([
    param('productId')
      .isInt({ min: 1 })
      .withMessage('Product ID must be a positive integer.'),
  ]),
  cartController.removeFromCart
);

// Clear cart
router.delete('/', cartController.clearCart);

// Validate cart for checkout (bonus)
router.post('/checkout/validate', cartController.validateCheckout);

module.exports = router;