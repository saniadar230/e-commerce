import { BaseRepository } from "../../common/BaseRepository.js"; // adjust path
import pool from "../../db/db.js";

// Every method takes an optional { client } so the service can run them
// inside a transaction. Without one, it uses the pool, as before.
class CartRepository extends BaseRepository {
  constructor() {
    super("carts");
  }

  // ===== customer / variant lookups =====
  async findActiveCustomer(
    customerId,
    { client = pool, forShare = false } = {},
  ) {
    // -- query: customer that exists and is not deleted
    const sql = `
      SELECT id
      FROM customers
      WHERE id = $1 AND is_deleted = false
      ${forShare ? "FOR SHARE" : ""}
    `;
    const result = await client.query(sql, [customerId]);
    return result.rows[0] ?? null;
  }

  async createCart(customerId, client = pool) {
    const result = await client.query(
      `INSERT INTO ${this.tableName} (customer_id) 
       VALUES ($1) RETURNING *`,
      [customerId],
    );
    return result.rows[0];
  }

  async findVariant(variantId, { client = pool } = {}) {
    // -- query: variant that exists and is not deleted (share-locked)
    const sql = `
      SELECT id, quantity
      FROM variants
      WHERE id = $1 AND is_deleted = false
      FOR SHARE
    `;
    const result = await client.query(sql, [variantId]);
    return result.rows[0] ?? null;
  }

  async findAll({
    limit = 10,
    offset = 0,
    customer_id = null,
    search = "",
    sortBy = "asc",
  } = {}) {
    // whitelist the direction, because ORDER BY can't use a placeholder
    const direction = sortBy.toUpperCase() === "DESC" ? "DESC" : "ASC";

    // -- query 1: rows of this page
    const dataSql = `
      SELECT * FROM ${this.tableName}
      WHERE ($1::uuid IS NULL OR customer_id = $1)
      ORDER BY id ${direction}
      LIMIT $2 OFFSET $3
    `;

    // -- query 2: total rows matching the same filter
    const countSql = `
      SELECT COUNT(*) FROM ${this.tableName}
      WHERE ($1::uuid IS NULL OR customer_id = $1::uuid)
    `;

    const [dataResult, countResult] = await Promise.all([
      pool.query(dataSql, [customer_id, limit, offset]),
      pool.query(countSql, [customer_id]),
    ]);

    const carts = dataResult.rows;
    if (carts.length === 0) {
      return { data: carts, total: Number(countResult.rows[0].count) };
    }

    const data = [];
    for (const cart of carts) {
      const itemsResult = await pool.query(
        `SELECT
           cp.variant_id,
           p.name AS product_name,
           v.price AS variant_price,
           cp.quantity AS cart_product_quantity
         FROM cart_products cp
         JOIN variants v ON v.id = cp.variant_id
         JOIN products p ON p.id = v.product_id
         WHERE cp.cart_id = $1
         ORDER BY cp.created_at, cp.variant_id`,
        [cart.id],
      );

      const { id, ...cartFields } = cart;
      data.push({ cart_id: id, ...cartFields, items: itemsResult.rows });
    }

    return {
      data,
      total: Number(countResult.rows[0].count),
    };
  }

  // ===== carts =====
  async findActiveCart(customerId, { client = pool, forUpdate = false } = {}) {
    // -- query: the customer's active cart
    const sql = `
      SELECT *
      FROM ${this.tableName}
      WHERE customer_id = $1 AND status = 'active'
      ${forUpdate ? "FOR UPDATE" : ""}
    `;

    const result = await client.query(sql, [customerId]);
    return result.rows[0] ?? null;
  }

  async findCartById(cartId, { client = pool, forUpdate = false } = {}) {
    const result = await client.query(
      `SELECT *
       FROM ${this.tableName}
       WHERE id = $1
       ${forUpdate ? "FOR UPDATE" : ""}`,
      [cartId],
    );

    return result.rows[0] ?? null;
  }

  // Implements the base create(): get the active cart, or create it
  async create(customerId, { client = pool } = {}) {
    // -- query: insert cart, or reuse the existing active one
    const sql = `
      INSERT INTO ${this.tableName} (customer_id)
      VALUES ($1)
      ON CONFLICT (customer_id)
      WHERE status = 'active'
      DO UPDATE SET customer_id = $1
      RETURNING id
    `;
    const result = await client.query(sql, [customerId]);
    return result.rows[0];
  }

  async touch(cartId, { client = pool } = {}) {
    // -- query: bump the cart's updated_at
    const sql = `UPDATE ${this.tableName} SET updated_at = CURRENT_TIMESTAMP WHERE id = $1`;
    await client.query(sql, [cartId]);
  }

  // ===== cart_products =====
  // ===== cart_products =====
  // ===== cart_products (paginated) =====
  // returns { data, total } -- total is needed to calculate totalPages
  async findCartProducts(
    cartId,
    { limit = 10, offset = 0, client = pool } = {},
  ) {
    // -- query 1: items of this page
    const dataSql = `
      SELECT cp.variant_id, p.name, v.price, cp.quantity
      FROM cart_products cp
      INNER JOIN variants v ON v.id = cp.variant_id
      INNER JOIN products p ON p.id = v.product_id
      WHERE cp.cart_id = $1
      ORDER BY cp.created_at, cp.variant_id
      LIMIT $2 OFFSET $3
    `;

    // -- query 2: total items in this cart
    const countSql = `SELECT COUNT(*) FROM cart_products WHERE cart_id = $1`;

    const [dataResult, countResult] = await Promise.all([
      client.query(dataSql, [cartId, limit, offset]),
      client.query(countSql, [cartId]),
    ]);

    return {
      data: dataResult.rows,
      total: Number(countResult.rows[0].count),
    };
  }

  async findCartProductsWithoutPagination(cartId, client = pool) {
    // -- query 1: items of this page
    const dataSql = `
      SELECT
        cp.variant_id,
        p.name AS product_name,
        p.description AS product_description,
        v.price AS variant_price,
        cp.quantity AS cart_product_quantity
      FROM cart_products cp
      INNER JOIN variants v ON v.id = cp.variant_id
      INNER JOIN products p ON p.id = v.product_id
      WHERE cp.cart_id = $1
      ORDER BY cp.created_at, cp.variant_id
    `;
    const dataResult = await client.query(dataSql, [cartId]);

    return dataResult.rows;
  }

  async addItem(cartId, variantId, stockQuantity, { client = pool } = {}) {
    // -- query: insert item, or +1 quantity (max 10 and max stock)
    const sql = `
      INSERT INTO cart_products (cart_id, variant_id, quantity)
      VALUES ($1, $2, 1)
      ON CONFLICT (cart_id, variant_id)
      DO UPDATE SET
        quantity = cart_products.quantity + 1,
        updated_at = CURRENT_TIMESTAMP
      WHERE cart_products.quantity < 10
        AND cart_products.quantity < $3
      RETURNING *
    `;
    const result = await client.query(sql, [cartId, variantId, stockQuantity]);
    return result.rows[0] ?? null;
  }

  async updateItemQuantity(
    cartId,
    variantId,
    quantity,
    { client = pool } = {},
  ) {
    // -- query: set the item's quantity
    const sql = `
      UPDATE cart_products
      SET quantity = $1,
          updated_at = CURRENT_TIMESTAMP
      WHERE cart_id = $2
      AND variant_id = $3
      RETURNING *
    `;
    const result = await client.query(sql, [quantity, cartId, variantId]);
    return result.rows[0] ?? null;
  }

  async removeItem(cartId, variantId, { client = pool } = {}) {
    // -- query: delete the item from the cart
    const sql = `DELETE FROM cart_products WHERE cart_id = $1 AND variant_id = $2 RETURNING *`;
    const result = await client.query(sql, [cartId, variantId]);
    return result.rows[0] ?? null;
  }
}

export default CartRepository;
