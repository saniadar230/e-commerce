
// order.controller.js
import { successReponse } from "../../helperFunctions/apiResponse.js";
import PaymentRepository from "../payments/payment.repository.js";
import PaymentService from "../payments/payment.service.js";
import stripe from "../../config/stripe.js";

export class PaymentController {
  constructor(paymentService) {
    this.paymentService = paymentService;
  }

  handleStripeWebhook = async (req, res) => {
  const signature = req.headers['stripe-signature'];
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const event = stripe.webhooks.constructEvent(req.body, signature, endpointSecret);


  // Handle the event
  switch (event.type) {
    case 'payment_intent.succeeded':
      // TODO: define and call a function to handle the event payment_intent.succeeded
      break;
    case 'payment_method.attached':
      // TODO: define and call a function to handle the event payment_method.attached
      break;
    default:
      console.log(`Unhandled event type ${event.type}`);
  }

  // Return a response to acknowledge receipt of the event
  response.json({received: true});
  }
}


export const paymentController = new PaymentController(
  new PaymentService(new PaymentRepository())
);
