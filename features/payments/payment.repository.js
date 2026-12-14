import stripe from "../../config/stripe.js";
import { BaseRepository } from "../../common/BaseRepository.js";
import pool from "../../db/db.js";
import { ValidationError } from "../../helperFunctions/apiError.js";

export default class PaymentRepository extends BaseRepository {
  constructor() {
    super("payments", ["status"]);
  }

  #mapLineItems(items) {
    return items.map((item) => {
      return {
        price_data: {
          currency: "PKR",
          product_data: {
            name: item.product_name,
            description: item.product_description,
          },
          unit_amount: Number(item.unit_price) * 100, // Convert to paisa (smallest currency unit)
        },
        quantity: item.quantity,
      };
    });
  }

  assertPageInRange(pageNo, pageSize, totalRecords) {
    const totalPages = Math.ceil(totalRecords / pageSize);
    // totalPages === 0 means no orders: return an empty page, not an error
    if (totalPages > 0 && pageNo > totalPages) {
      throw new ValidationError(
        `Page number cannot be greater than total number of pages: ${totalPages}`
      );
    }
  }

  async countAll() {
    const r = await pool.query(`SELECT COUNT(*) FROM ${this.tableName}`);
    return Number(r.rows[0].count);
  }

  async findAll(sortBy, limit, offset, customer_id) {
    const string = customer_id ? `LIMIT $2 OFFSET $3` : `LIMIT $1 OFFSET $2`;
    const where = customer_id ? `WHERE customer_id = $1` : ``;

    const r = await pool.query(
      `SELECT * FROM payments ${where}
        ORDER BY created_at ${sortBy}, payment_id
        ${string}`,
      customer_id ? [customer_id, limit, offset] : [limit, offset]
    );
    return r.rows;
  }

  async findById(paymentId, customerId = null) {
    const values = [paymentId];

    let query = `
      SELECT * FROM payments
      WHERE payment_id = $1
    `;

    if (customerId) {
      values.push(customerId);
      query += ` AND customer_id = $2`;
    }

    const result = await pool.query(query, values);

    return result.rows[0] ?? null;
  }

  async markAsPaid(paymentId) {
    const r = await pool.query(
      `Update payments
        SET status = 'paid'
      WHERE payment_method = 'cod' AND payment_id = $1
      RETURNING *`,
      [paymentId]
    );
    return r.rows[0];
  }

  async createPaymentRecord(
    client = pool,
    orderId,
    customer_id,
    amount,
    paymentType,
    sessionId
  ) {
    const sql = `INSERT INTO ${this.tableName} 
    (order_id, customer_id, amount, payment_method, transaction_id)
    VALUES ($1, $2, $3, $4, $5)`;
    const result = await client.query(sql, [
      orderId,
      customer_id,
      amount,
      paymentType,
      sessionId,
    ]);
    return result.rows[0];
  }

  async findVariantIdsPaidFor(client = pool, transaction_id) {
    const result = await client.query(
      `
      SELECT oi.variant_id, oi.quantity  FROM payments p
      INNER JOIN orders o ON o.id = p.order_id
      INNER JOIN order_items oi on oi.order_id = o.id
      WHERE transaction_id = $1`,
      [transaction_id]
    );

    return result.rows;
  }

  async insertPayment(
    client = pool,
    orderId,
    userId,
    amount,
    paymentType,
    items
  ) {
    const lineItems = this.#mapLineItems(items);

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: lineItems,
      allowed_payment_method_types: ["card"],
      expires_at: Math.floor(Date.now() / 1000) + 40 * 60,
      // customer_email: `${userEmail}`,
      success_url: `https://example.com/success`,
      // cancel_url: `https://example.com/error`,
    });

    const createPaymentRecord = await this.createPaymentRecord(
      client,
      orderId,
      userId,
      amount,
      paymentType,
      session.id
    );

    return session;
  }

  async updateStatus(client = pool, transactionId, status) {
    await client.query(
      `
      UPDATE ${this.tableName}
      SET status = '${status}'
      WHERE transaction_id = $1`,
      [transactionId]
    );
  }

  // find the payment record of an order
  async findByOrderId(orderId) {
    const result = await pool.query(
      `SELECT payment_id, status
     FROM payments
     WHERE order_id = $1
     ORDER BY created_at DESC
     LIMIT 1`,
      [orderId]
    );
    return result.rows[0];
  }
}
