import express from "express";
import { paymentController } from "./payment.controller.js";
import { validate } from "../../middleware/validate.js";
import { idSchema } from "../../schemas/common.js";
import { getAllPayments } from "./payment.validator.js";

import { requireAuth } from "../../middleware/requireAuth.js";
import { adminMiddleware } from "../../middleware/requireRole.js";

const stripeWebhookRoutes = express.Router();
const paymentRoutes = express.Router();

// stripe webhook -- no auth
stripeWebhookRoutes.post("/", paymentController.handleStripeWebhook);


// get payment -- admin only
paymentRoutes.get(
  "/",
  requireAuth,
  adminMiddleware,
  validate(getAllPayments, "query"),
  paymentController.getAllPayments
);

// only admin and payment owner
paymentRoutes.get(
  "/:id",
  requireAuth,
  validate(idSchema, "params"),
  paymentController.getPaymentById
);

// admin only
paymentRoutes.patch(
  "/:id/mark-as-paid",
  requireAuth,
  adminMiddleware,
  validate(idSchema, "params"),
  paymentController.markAsPaid
);

export { stripeWebhookRoutes, paymentRoutes };
