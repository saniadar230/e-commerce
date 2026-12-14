import PaymentRepository from "./payment.repository.js";
import { getPagination, buildMeta } from "../../common/pagination.js"; // adjust path
import withTransaction from "../../helperFunctions/withTransaction.js";
import { OrderRepository } from "../orders/order.repository.js";
import { removeResponseFields } from "../../helperFunctions/helperFunctions.js";
import { NotFoundError } from "../../helperFunctions/apiError.js";

class PaymentService {
  constructor(
    paymentRepository = new PaymentRepository(),
    orderRepository = new OrderRepository()
  ) {
    this.paymentRepository = paymentRepository;
    this.orderRepository = orderRepository;
  }

  async getAllPayments(pageNo, pageSize, sortBy, customer_id) {
    const totalRecords = await this.paymentRepository.countAll();
    this.paymentRepository.assertPageInRange(pageNo, pageSize, totalRecords);

    const { limit, offset } = getPagination(pageNo, pageSize);
    const orders = await this.paymentRepository.findAll(
      sortBy,
      limit,
      offset,
      customer_id
    );

    return {
      pagination: buildMeta({
        page: pageNo,
        limit: pageSize,
        total: totalRecords,
      }),
      data: removeResponseFields(orders),
    };
  }

  async findById(paymentId, customerId = null) {
    const payment = await this.paymentRepository.findById(
      paymentId,
      customerId
    );
    if (!payment) throw new NotFoundError("Payment not found");

    return {
      payment,
    };
  }

  async markAsPaid(paymentId) {
    const payment = await this.paymentRepository.markAsPaid(paymentId);
    if (!payment) throw new NotFoundError("Payment not found");

    return {
      payment,
    };
  }

  async handleStripeWebhook(event, transactionId) {
    switch (event.type) {
      case "checkout.session.completed":
        return await withTransaction(async (client) => {
          console.log(transactionId);
          await this.paymentRepository.updateStatus(
            client,
            transactionId,
            "paid"
          );
          await this.orderRepository.updateOrderStatusByTransactionId(
            client,
            transactionId,
            "paid"
          );

          const result = await this.paymentRepository.findVariantIdsPaidFor(
            client,
            transactionId
          );

          console.log(result);
          const variantIds = result.map((variant) => variant.variant_id);
          const quantity = result.map((variant) => variant.quantity);

          for (let i = 0; i < result.length; i++) {
            await this.orderRepository.decrementStock(
              client,
              variantIds[i],
              quantity[i]
            );
          }
        });
      case "checkout.session.expired":
        return await withTransaction(async (client) => {
          await this.paymentRepository.updateStatus(
            client,
            transactionId,
            "unpaid"
          );

          const result = await this.paymentRepository.findVariantIdsPaidFor(
            client,
            transactionId
          );
          const variantIds = result.map((variant) => variant.variant_id);
          const quantity = result.map((variant) => variant.quantity);

          for (let i = 0; i < result.length; i++) {
            await this.orderRepository.reverseReservedStock(
              client,
              variantIds[i],
              quantity[i]
            );
          }
        });
    }
  }
}

export default PaymentService;
