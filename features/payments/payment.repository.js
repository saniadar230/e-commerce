import stripe from "../../config/stripe.js";
import { BaseRepository } from "../../common/BaseRepository.js";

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

  async createPaymentRecord(client = pool, orderId, userId, amount, paymentType, sessionId) {
    const sql = `INSERT INTO ${this.tableName} 
    (order_id, user_id, amount, payment_method, transaction_id)
    VALUES ($1, $2, $3, $4, $5)`;
    const result = await this.client.query(sql, [
      orderId,
      userId,
      amount,
      paymentType,
      sessionId,
    ]);
    return result.rows[0];
  }

  async insertPayment(orderId, userId, amount, paymentType, items) {
    const lineItems = this.#mapLineItems(items);

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: lineItems,
      allowed_payment_method_types: ["card"],
      expires_at: new Date.getTime() / 1000 + 15 * 60,
      // customer_email: `${userEmail}`,
      success_url: `https://example.com/success`,
      // cancel_url: `https://example.com/error`,
    });

    const createPaymentRecord = await this.createPaymentRecord(
      orderId,
      userId,
      amount,
      paymentType,
      session.id,
    );

    return session;
  }
}
