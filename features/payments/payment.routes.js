import express from "express";
import { paymentController } from "./payment.controller.js";
import { validate } from "../../middleware/validate.js";
import { idSchema } from "../../schemas/common.js";
import { getAllPayments } from "./payment.validator.js";

const stripeWebhookRoutes = express.Router();
const paymentRoutes = express.Router();

stripeWebhookRoutes.post("/", paymentController.handleStripeWebhook);

paymentRoutes.get(
  "/",
  validate(getAllPayments, "query"),
  paymentController.getAllPayments
);

paymentRoutes.get(
  "/:id",
  validate(idSchema, "params"),
  paymentController.getPaymentById
);

paymentRoutes.patch(
  "/:id/mark-as-paid",
  validate(idSchema, "params"),
  paymentController.markAsPaid
);

export { stripeWebhookRoutes, paymentRoutes };
