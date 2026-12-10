import Stripe from "stripe";
import { ValidationError } from "../../helperFunctions/apiError.js";

export function stripeErrorTranslator(err) {
  if (err instanceof Stripe.errors.StripeError) {
    switch (err.type) {
      case "StripeSignatureVerificationError":
        return new ValidationError("Invalid stripe webhook signature", []);

      case "StripeInvalidRequestError":
        return new ValidationError("Invalid request", []);

      default:
        return;
    }
  }
}
