// order.service.js
import withTransaction from "../../helperFunctions/withTransaction.js";
import { removeResponseFields } from "../../helperFunctions/helperFunctions.js";
import { getPagination, buildMeta } from "../../common/pagination.js";
import CartRepository from "../cart/cart.repository.js";
import {
  ValidationError,
  NotFoundError,
  ConflictError,
} from "../../helperFunctions/apiError.js";
import PaymentRepository from "../payments/payment.repository.js";

// All money values (prices, discounts, totals) are integer cents.
// node-pg returns bigint/numeric columns as strings, so convert with Number().
export class OrderService {
  constructor(orderRepository, cartRepository, paymentRepository) {
    this.orderRepository = orderRepository;
    this.cartRepository = cartRepository;
    this.paymentRepository = paymentRepository;
  }

  // ---------- helpers ----------
  #assertPageInRange(pageNo, pageSize, totalRecords) {
    const totalPages = Math.ceil(totalRecords / pageSize);
    // totalPages === 0 means no orders: return an empty page, not an error
    if (totalPages > 0 && pageNo > totalPages) {
      throw new ValidationError(
        `Page number cannot be greater than total number of pages: ${totalPages}`
      );
    }
  }

  // ---------- LIST ----------
  async getAllOrders(pageNo, pageSize, sortBy, customerId) {
    const totalRecords = customerId
      ? await this.orderRepository.countByCustomer(customerId)
      : await this.orderRepository.countAll();
    this.#assertPageInRange(pageNo, pageSize, totalRecords);

    const { limit, offset } = getPagination({ pageNo, pageSize });
    const orders = await this.orderRepository.findAll(
      sortBy,
      limit,
      offset,
      customerId
    );

    return {
      pagination: buildMeta({
        pageNo,
        pageSize,
        total: totalRecords,
      }),
      data: removeResponseFields(orders),
    };
  }

  async getCustomerOrders(customerId, pageNo, pageSize, sortBy) {
    const totalRecords = await this.orderRepository.countByCustomer(customerId);
    this.#assertPageInRange(pageNo, pageSize, totalRecords);

    const { limit, offset } = getPagination({ pageNo, pageSize });
    const orders = await this.orderRepository.findByCustomer(
      customerId,
      sortBy,
      limit,
      offset
    );

    return {
      pagination: buildMeta({ pageNo, pageSize, total: totalRecords }),
      data: removeResponseFields(orders),
    };
  }

  // ---------- SINGLE ORDER ----------
  async getOrderById(orderId, customerId = null) {
    const order = await this.orderRepository.findById(orderId, customerId);
    if (!order) throw new NotFoundError("Order not found");

    const [items, payments] = await Promise.all([
      this.orderRepository.findItems(orderId),
    ]);

    const [cleanOrder] = removeResponseFields([order]);
    return { ...cleanOrder, items };
  }

  // ---------- CREATE ORDER ----------
  #priceCartLines(rows) {
    let totalCents = 0;

    const items = rows.map((row) => {
      if (row.variant_stock < row.cart_product_quantity) {
        throw new ConflictError(`Insufficient stock for ${row.name}`);
      }

      const unitPrice = Number(row.variant_price);
      totalCents += unitPrice * row.cart_product_quantity;

      return {
        variant_id: row.variant_id,
        product_name: row.product_name,
        quantity: row.cart_product_quantity,
        // calculated above
        unit_price: unitPrice,
        product_description: row.product_description,
      };
    });

    return { items, totalCents };
  }

  // before creating order -- customer should exist
  async createOrder(
    customerId,
    status,
    customerName,
    customerEmail,
    customerPhoneNum,
    delivery_address,
    paymentType,
    idempotencyKey
  ) {
    const repo = this.orderRepository;

    // 1. Check for key
    const result = await repo.findIdempotencyKey(idempotencyKey);

    if (result?.key) {
      const order = await repo.findById(result.order_id);
      const items = await repo.findItems(result.order_id);
      return {
        order_id: order.id,
        payment_type: order.paymentType,
        status: order.status,
        created_at: order.created_at,
        total_amount: order.total_amount,
        items,
      };
    }

    return withTransaction(async (client) => {
      // 2. Customer and cart checks
      if (!(await repo.lockCustomer(client, customerId)))
        throw new NotFoundError("Customer not found");

      // any request that committed while we waited is now visible
      const again = await repo.findIdempotencyKey(idempotencyKey, client);
      if (again?.key) {
        const order = await repo.findById(orderId);
        const items = await repo.findItemsByOrderId(orderId, client);
        return {
          order_id: order.id,
          payment_type: order.paymentType,
          status: order.status,
          created_at: order.created_at,
          total_amount: order.total_amount,
          items,
        };
      }

      // Lock the cart once so nobody else can check it out twice
      const cart = await repo.lockActiveCart(client, customerId);
      if (!cart) throw new NotFoundError("Cart not found");

      const cartProducts =
        await this.cartRepository.findCartProductsWithoutPagination(
          cart.id,
          client
        );
      if (cartProducts.length === 0)
        throw new NotFoundError("No products were found in the cart");

      // 3. Validate stock and compute prices
      const { items, totalCents } = this.#priceCartLines(cartProducts);
      if (totalCents <= 0)
        throw new ConflictError("Order total must be greater than zero");

      // 4. Order + payment + items (prices snapshotted)
      const order = await repo.insertOrder(
        client,
        customerId,
        "unpaid",
        totalCents,
        customerName,
        customerEmail,
        customerPhoneNum,
        delivery_address,
        paymentType,
        cart.id
      );
      await repo.insertItems(client, order.id, items);

      // 5. Decrement stock (WHERE guard is a safety net on top of row locks)
      for (const item of items) {
        const updated = await repo.reserveStock(
          client,
          item.variant_id,
          item.quantity
        );
        if (updated === 0)
          throw new ConflictError(`Insufficient stock for ${item.name}`);
      }

      // 6. Close the cart so it can't be checked out again
      await repo.markCartConverted(client, cart.id);
      await repo.insertOrderIdempotencyKey(client, order.id);

      let payment_session;
      if (paymentType === "card") {
        // 7. Create payment record
        payment_session = await this.paymentRepository.insertPayment(
          client,
          order.id,
          customerId,
          totalCents,
          "card",
          items
        );
      } else if (paymentType === "cod") {
        // 7. Create payment record
        await this.paymentRepository.createPaymentRecord(
          client,
          order.id,
          customerId,
          totalCents,
          "cod",
          null
        );
      }

      return {
        order_id: order.id,
        payment_type: order.paymentType,
        status: order.status,
        created_at: order.created_at,
        total_amount: totalCents,
        items,
        ...(payment_session && { payment_session_url: payment_session.url }),
      };
    });
  }

  async updateOrderStatus(orderId, status) {
    // 1. get the order
    const order = await this.orderRepository.findById(orderId);
    console.log(order.payment_type);
    if (!order) {
      throw new NotFoundError("order not found");
    }

    // 2. payment checks only when admin sets 'paid'
    if (status === "paid") {
      const payment = await this.paymentRepository.findByOrderId(orderId);
      if (!payment) {
        throw new NotFoundError("payment not found for this order");
      }

      if (order.payment_type === "card") {
        // card: Stripe is the source of truth (webhook saved it)
        if (payment.status !== "paid") {
          throw new ValidationError("Stripe payment is not completed for this order");
        }
      } else if (order.payment_type === "cod") {
        // COD: admin confirms, so update the payment record too
        await this.paymentRepository.markAsPaid(payment.payment_id);
      }
    }

    // 3. update the order
    const updated = await this.orderRepository.updateOrderStatus(orderId, status);
    if (!updated) {
      throw new NotFoundError("order not found");
    }
    return updated;
  }
}
