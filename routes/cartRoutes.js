const express = require('express');
const { body, param } = require('express-validator');
const cartController = require('../controllers/cartController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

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

router.get('/', cartController.getCart);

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

router.delete(
  '/:productId',
  validate([
    param('productId')
      .isInt({ min: 1 })
      .withMessage('Product ID must be a positive integer.'),
  ]),
  cartController.removeFromCart
);

router.delete('/', cartController.clearCart);

router.post('/checkout/validate', cartController.validateCheckout);

module.exports = router;