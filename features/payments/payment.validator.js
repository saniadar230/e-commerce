import Joi from "joi";
import { baseListSchema, uuidSchema } from "../../schemas/common.js";

export const getAllPayments = Joi.object({
  ...baseListSchema,
  customer_id: uuidSchema.optional(),
});

export const getPaymentById = Joi.object({
  payment_id: uuidSchema.required(),
});
