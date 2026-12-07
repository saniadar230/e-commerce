import Stripe from "stripe";

export async function stripeErrorTranslator(err) {
  if (err instanceof Stripe.errors.StripeError) {
    switch (err.type) {
      case "StripeSignatureVerificationError":
        return new ValidationError("Invalid stripe webhook signature", []);
    }
  }

  return err;
}
