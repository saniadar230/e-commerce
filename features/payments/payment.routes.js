import express from "express";
import { paymentController } from "./payment.controller.js";


const stripeWebhookRoutes = express.Router();

stripeWebhookRoutes.post("/", paymentController.handleStripeWebhook);

export { stripeWebhookRoutes };