# E-commerce Cart Backend

A backend REST API for managing a shopping cart system.

## Tech Stack

- Node.js
- Express.js
- PostgreSQL
- Sequelize
- JWT

## Project Structure

```
ecommerce-cart/
├── config/
│   └── database.js
├── controllers/
│   ├── authController.js
│   └── cartController.js
├── middleware/
│   ├── auth.js
│   ├── errorHandler.js
│   └── validate.js
├── models/
│   ├── index.js
│   ├── User.js
│   ├── Product.js
│   └── CartItem.js
├── repositories/
│   ├── cartRepository.js
│   └── productRepository.js
├── routes/
│   ├── authRoutes.js
│   └── cartRoutes.js
├── services/
│   ├── authService.js
│   └── cartService.js
├── utils/
│   ├── AppError.js
│   └── seedData.js
├── tests/
│   └── cart.test.js
├── app.js
├── .env.example
└── package.json
```


## Database Design

I used 3 tables:

**users** — stores registered users

**products** — stores product info and stock count

**cart_items** — links users to products with quantity

The important thing is the `UNIQUE(user_id, product_id)` 
constraint on cart_items. This makes sure the same 
product never appears twice in a user's cart, even 
if two requests come at the same time.

---

