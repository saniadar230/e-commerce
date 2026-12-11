// order.controller.js
import { successResponse } from "../../helperFunctions/apiResponse.js";
import PaymentRepository from "../payments/payment.repository.js";
import PaymentService from "../payments/payment.service.js";
import stripe from "../../config/stripe.js";
import { OrderRepository } from "../orders/order.repository.js";

export class PaymentController {
  constructor(paymentService) {
    this.paymentService = paymentService;
  }

  handleStripeWebhook = async (req, res) => {
    const signature = req.headers["stripe-signature"];
    let event;
    let sessionId;

    console.info("[Stripe webhook] Request received", {
      hasSignature: Boolean(signature),
      contentType: req.headers["content-type"],
    });

    try {
      const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;
      event = stripe.webhooks.constructEvent(
        req.body,
        signature,
        endpointSecret
      );
      sessionId = event.data?.object?.id;

      console.info("[Stripe webhook] Signature verified", {
        eventId: event.id,
        eventType: event.type,
        sessionId,
      });

      await this.paymentService.handleStripeWebhook(event, sessionId);

      console.info("[Stripe webhook] Event processed", {
        eventId: event.id,
        eventType: event.type,
        sessionId,
      });

      return res.json({ received: true });
    } catch (error) {
      console.error("[Stripe webhook] Processing failed", {
        eventId: event?.id,
        eventType: event?.type,
        sessionId,
        message: error.message,
      });
      throw error;
    }
  };

  getAllPayments = async (req, res) => {
    const { pageNo, pageSize, sortBy, customer_id } = req.query;
    const result = await this.paymentService.getAllPayments(
      pageNo,
      pageSize,
      sortBy,
      customer_id
    );
    return successResponse(
      res,
      result.data,
      200,
      "Payments were retrieved successfully",
      result.pagination
    );
  };

  getPaymentById = async (req, res) => {
    const { id } = req.params;

    const customerId =
      req.auth.role === "admin" ? null : req.auth.id;

    const result = await this.paymentService.findById(id, customerId);

    return successResponse(res, result, 200, "Payment was found!");
  };

  markAsPaid = async (req, res) => {
    const { id } = req.params;

    const result = await this.paymentService.markAsPaid(id);

    return successResponse(res, result, 200, "Payment was marked paid!");
  };
}

export const paymentController = new PaymentController(
  new PaymentService(new PaymentRepository(), new OrderRepository())
);
