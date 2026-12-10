import { postgresErrorTranslator } from "./postgres.translator.js";
import { stripeErrorTranslator } from "./stripe.translator.js";
import { expressJsonErrorTranslator } from "./expressJson.translator.js";

export default [
  expressJsonErrorTranslator,
  postgresErrorTranslator,
  stripeErrorTranslator,
];
