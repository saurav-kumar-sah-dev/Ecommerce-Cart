# E-commerce Cart System — Backend Assignment

## Tech Stack
- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: PostgreSQL
- **ORM**: Sequelize
- **Authentication**: JWT

---

## Setup Instructions

### Prerequisites
- Node.js (v16+)
- PostgreSQL (v13+)

### Step 1: Clone the repository
```bash
git clone <repository-url>
cd ecommerce-cart
```

### Step 2: Install dependencies
```bash
npm install
```

### Step 3: Create database
```bash
# Open psql and run:
CREATE DATABASE ecommerce_cart;
```

### Step 4: Configure environment
```bash
# Create .env file with these values:
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=ecommerce_cart
DB_USER=postgres
DB_PASSWORD=your_password
JWT_SECRET=your_secret_key
JWT_EXPIRES_IN=24h
NODE_ENV=development
```

### Step 5: Seed test data
```bash
npm run seed
```

### Step 6: Start server
```bash
npm run dev
```

Server will start at: **http://localhost:3000**

---

## Test Credentials (after seeding)
```
Email: alice@example.com | Password: password123
Email: bob@example.com   | Password: password123
```

---

## API Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | /api/auth/register | Register new user | No |
| POST | /api/auth/login | Login user | No |
| POST | /api/cart | Add item to cart | Yes |
| GET | /api/cart | View cart | Yes |
| PUT | /api/cart/:productId | Update item quantity | Yes |
| DELETE | /api/cart/:productId | Remove item from cart | Yes |
| DELETE | /api/cart | Clear entire cart | Yes |
| POST | /api/cart/checkout/validate | Validate cart for checkout | Yes |

---

## My Approach

### Architecture
I used a **3-layer architecture**:
```
Controller → Service → Repository
```
- **Controller**: Handles HTTP requests and responses
- **Service**: Contains all business logic and validation
- **Repository**: Handles all database operations

This makes the code clean, testable, and maintainable.

---

## Database Design

### Tables
- **users** — stores user accounts
- **products** — stores product info with stock
- **cart_items** — stores cart data per user

### Key Design Decision
I used `UNIQUE(user_id, product_id)` constraint on `cart_items` table.
This prevents duplicate cart rows at the **database level**, even if 
concurrent requests try to add the same product twice.

---

## Inventory Handling

### When should inventory be reduced?

**My answer: When payment succeeds (Option C)**

| Stage | Action |
|-------|--------|
| Add to Cart | ✅ Validate stock only — do NOT reduce |
| Place Order | ✅ Revalidate stock — create order |
| Payment Success | ✅ Reduce stock — confirm order |

### Why?
- Cart = user **interest**, not commitment
- If we reduce stock on add-to-cart, abandoned carts 
  would lock stock unfairly
- Multiple users can have the same item in cart
- Stock only reduces when money is actually received

### Real Example from Assignment:
```
Product stock = 5

User A adds 5 to cart → stock stays 5 ✅
User B adds 5 to cart → stock stays 5 ✅

User B places order and pays → stock becomes 0
User A tries to place order → REJECTED ❌ (stock = 0)
```

---

## Business Rules Implemented

### 1. Add to Cart — No Inventory Reduction
- Validates product exists
- Validates product is active
- Validates stock is available
- Does NOT reduce stock

### 2. Duplicate Product Handling
- Same product added again = quantity increases
- Total quantity validated against available stock

```
Example:
Product stock = 5
User has 3 in cart
User tries to add 4 more
Final quantity = 7 → REJECTED ❌ (only 5 available)
```

### 3. Quantity Update Rules
- Quantity must be >= 0
- If quantity = 0 → treated as REMOVE item
- Quantity must not exceed available stock

### 4. Cart Calculation
- Uses CURRENT product price (not price at time of adding)
- Shows subtotal per item
- Shows total cart amount
- Shows warnings for unavailable items

---

## Edge Cases Handled

| Edge Case | How Handled |
|-----------|-------------|
| Product not found | 404 error |
| Product inactive | 400 error |
| Product out of stock | 400 error |
| Quantity exceeds stock | 400 error with available stock info |
| Same product added twice | Quantity increased, total validated |
| Cart item not found | 404 error |
| Empty cart | Returns empty array with zero totals |
| Unauthorized user | 401 error |
| Price changed after adding | Cart shows current price always |
| Stock changed after adding | Warning shown in cart response |
| Concurrent requests | Row-level locking with transactions |
| Quantity set to 0 | Treated as remove item |
| Checkout with bad items | Checkout validation endpoint flags all issues |

---

## Concurrency Handling

For simultaneous add-to-cart requests, I use:
- **Database transactions** for atomicity
- **SELECT FOR UPDATE** for row-level locking
- **UNIQUE constraint** as database-level safety net

---

## Price Decision

**I chose current price over locked price because:**
1. Simpler implementation
2. Customer-friendly (they see price drops)
3. Industry standard (Amazon, Flipkart work this way)
4. Price locking should happen at ORDER stage, not cart stage

---

## Assumptions Made

1. One cart per user (no cart history)
2. All prices in single currency
3. No product variants (no sizes/colors)
4. No guest cart support
5. Cart items never expire (no auto-cleanup)
6. No coupon/discount system

---

## Bonus Features Implemented

- ✅ Checkout validation endpoint
- ✅ Concurrency handling with transactions
- ✅ Warnings for unavailable cart items
- ✅ Row-level locking for simultaneous requests
- ✅ Unit tests