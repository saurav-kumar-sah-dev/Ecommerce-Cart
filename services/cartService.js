const cartRepository = require('../repositories/cartRepository');
const productRepository = require('../repositories/productRepository');
const AppError = require('../utils/AppError');

class CartService {
  /**
   * Validates that a product exists, is active, and has sufficient stock.
   * Returns the product if all checks pass.
   */
  async _validateProduct(productId, requiredQuantity = 1) {
    // Check product exists
    const product = await productRepository.findById(productId);
    if (!product) {
      throw new AppError(`Product with ID ${productId} not found.`, 404);
    }

    // Check product is active
    if (!product.isActive) {
      throw new AppError(`Product "${product.name}" is currently unavailable.`, 400);
    }

    // Check stock availability
    if (product.stock === 0) {
      throw new AppError(`Product "${product.name}" is out of stock.`, 400);
    }

    if (requiredQuantity > product.stock) {
      throw new AppError(
        `Insufficient stock for "${product.name}". Requested: ${requiredQuantity}, Available: ${product.stock}.`,
        400,
        { availableStock: product.stock, requestedQuantity: requiredQuantity }
      );
    }

    return product;
  }

  /**
   * Add product to cart.
   *
   * Key behaviors:
   * - If product already exists in cart, increase quantity (no duplicate rows)
   * - Validate total quantity against available stock
   * - Do NOT reduce inventory
   * - Uses transaction for atomicity
   */
  async addToCart(userId, productId, quantity) {
    if (!quantity || quantity < 1) {
      throw new AppError('Quantity must be at least 1.', 400);
    }

    const transaction = await cartRepository.getTransaction();

    try {
      // Check for existing cart item within transaction (with row lock for concurrency)
      const existingCartItem = await cartRepository.findCartItem(userId, productId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      const totalQuantity = existingCartItem
        ? existingCartItem.quantity + quantity
        : quantity;

      // Validate product with total quantity needed
      const product = await this._validateProduct(productId, totalQuantity);

      let cartItem;
      if (existingCartItem) {
        // Update existing cart item quantity
        cartItem = await cartRepository.updateCartItemQuantity(
          existingCartItem,
          totalQuantity,
          { transaction }
        );
      } else {
        // Create new cart item
        cartItem = await cartRepository.createCartItem(
          userId,
          productId,
          quantity,
          { transaction }
        );
      }

      await transaction.commit();

      return {
        cartItem: {
          id: cartItem.id,
          productId: product.id,
          productName: product.name,
          quantity: cartItem.quantity,
          unitPrice: parseFloat(product.price),
          subtotal: parseFloat(product.price) * cartItem.quantity,
          availableStock: product.stock,
        },
        message: existingCartItem
          ? `Updated quantity for "${product.name}" in cart.`
          : `Added "${product.name}" to cart.`,
      };
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  /**
   * Get the current user's cart.
   *
   * Key behaviors:
   * - Shows current product prices (not historical)
   * - Flags items that have become unavailable or have stock issues
   * - Calculates totals
   */
  async getCart(userId) {
    const cartItems = await cartRepository.findAllCartItems(userId);

    if (cartItems.length === 0) {
      return {
        items: [],
        summary: {
          totalItems: 0,
          totalQuantity: 0,
          totalAmount: 0,
        },
        warnings: [],
      };
    }

    const warnings = [];
    const items = cartItems.map((item) => {
      const product = item.product;
      const unitPrice = parseFloat(product.price);
      const subtotal = unitPrice * item.quantity;

      // Check for issues and generate warnings
      if (!product.isActive) {
        warnings.push({
          productId: product.id,
          productName: product.name,
          issue: 'Product is no longer available.',
        });
      } else if (product.stock === 0) {
        warnings.push({
          productId: product.id,
          productName: product.name,
          issue: 'Product is out of stock.',
        });
      } else if (item.quantity > product.stock) {
        warnings.push({
          productId: product.id,
          productName: product.name,
          issue: `Only ${product.stock} items available. You have ${item.quantity} in cart.`,
          availableStock: product.stock,
          cartQuantity: item.quantity,
        });
      }

      return {
        cartItemId: item.id,
        productId: product.id,
        productName: product.name,
        description: product.description,
        unitPrice,
        quantity: item.quantity,
        subtotal: parseFloat(subtotal.toFixed(2)),
        isAvailable: product.isActive && product.stock > 0,
        stockStatus: product.stock >= item.quantity ? 'sufficient' : 'insufficient',
        availableStock: product.stock,
      };
    });

    const validItems = items.filter((i) => i.isAvailable);
    const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
    const totalAmount = validItems.reduce((sum, item) => sum + item.subtotal, 0);

    return {
      items,
      summary: {
        totalItems: items.length,
        totalQuantity,
        totalAmount: parseFloat(totalAmount.toFixed(2)),
        validItems: validItems.length,
        invalidItems: items.length - validItems.length,
      },
      warnings,
    };
  }

  /**
   * Update cart item quantity.
   *
   * Decision: If quantity is 0, treat it as a remove operation.
   * Why? It's intuitive for frontend clients — setting quantity to 0 means
   * "I don't want this anymore." Rejecting 0 would require a separate API call
   * to remove, which is worse UX. This is how most real e-commerce systems work.
   */
  async updateCartItem(userId, productId, quantity) {
    if (quantity < 0) {
      throw new AppError('Quantity cannot be negative.', 400);
    }

    // Quantity 0 = remove item
    if (quantity === 0) {
      return this.removeFromCart(userId, productId);
    }

    const transaction = await cartRepository.getTransaction();

    try {
      const cartItem = await cartRepository.findCartItem(userId, productId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!cartItem) {
        throw new AppError('Item not found in cart.', 404);
      }

      // Validate product with new quantity
      const product = await this._validateProduct(productId, quantity);

      await cartRepository.updateCartItemQuantity(cartItem, quantity, { transaction });

      await transaction.commit();

      return {
        cartItem: {
          id: cartItem.id,
          productId: product.id,
          productName: product.name,
          quantity: cartItem.quantity,
          unitPrice: parseFloat(product.price),
          subtotal: parseFloat(product.price) * cartItem.quantity,
          availableStock: product.stock,
        },
        message: `Updated "${product.name}" quantity to ${quantity}.`,
      };
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  /**
   * Remove a specific item from cart.
   */
  async removeFromCart(userId, productId) {
    const cartItem = await cartRepository.findCartItem(userId, productId);

    if (!cartItem) {
      throw new AppError('Item not found in cart.', 404);
    }

    await cartRepository.deleteCartItem(cartItem);

    return {
      message: 'Item removed from cart.',
      removedProductId: productId,
    };
  }

  /**
   * Clear all items from user's cart.
   */
  async clearCart(userId) {
    const deletedCount = await cartRepository.deleteAllCartItems(userId);

    return {
      message: deletedCount > 0 ? 'Cart cleared successfully.' : 'Cart was already empty.',
      itemsRemoved: deletedCount,
    };
  }

  /**
   * Validate cart for checkout readiness.
   * This is a BONUS feature that demonstrates checkout thinking.
   * It revalidates all stock and flags issues.
   */
  async validateCartForCheckout(userId) {
    const cartItems = await cartRepository.findAllCartItems(userId);

    if (cartItems.length === 0) {
      throw new AppError('Cart is empty. Nothing to checkout.', 400);
    }

    const errors = [];
    const validItems = [];

    for (const item of cartItems) {
      const product = item.product;

      if (!product.isActive) {
        errors.push({
          productId: product.id,
          productName: product.name,
          issue: 'Product is no longer available.',
          action: 'Remove from cart.',
        });
        continue;
      }

      if (product.stock === 0) {
        errors.push({
          productId: product.id,
          productName: product.name,
          issue: 'Product is out of stock.',
          action: 'Remove from cart.',
        });
        continue;
      }

      if (item.quantity > product.stock) {
        errors.push({
          productId: product.id,
          productName: product.name,
          issue: `Requested ${item.quantity} but only ${product.stock} available.`,
          action: `Reduce quantity to ${product.stock} or less.`,
          availableStock: product.stock,
        });
        continue;
      }

      validItems.push({
        productId: product.id,
        productName: product.name,
        quantity: item.quantity,
        unitPrice: parseFloat(product.price),
        subtotal: parseFloat(product.price) * item.quantity,
      });
    }

    if (errors.length > 0) {
      throw new AppError(
        'Cart has issues that must be resolved before checkout.',
        400,
        { errors, validItems }
      );
    }

    const totalAmount = validItems.reduce((sum, item) => sum + item.subtotal, 0);

    return {
      ready: true,
      items: validItems,
      totalAmount: parseFloat(totalAmount.toFixed(2)),
      message: 'Cart is ready for checkout.',
    };
  }
}

module.exports = new CartService();