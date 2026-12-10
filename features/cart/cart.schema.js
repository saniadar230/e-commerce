import Joi from "joi";

const customerId = Joi.string()
  .guid({ version: ["uuidv4"] })
  .required()
  .messages({
    "string.base": "Customer ID must be a string",
    "string.empty": "Customer ID is required",
    "string.guid": "Customer ID must be a valid UUIDv4",
    "any.required": "Customer ID is required",
  });

const variantId = Joi.string()
  .guid({ version: ["uuidv4"] })
  .required()
  .messages({
    "string.base": "Variant ID must be a string",
    "string.empty": "Variant ID is required",
    "string.guid": "Variant ID must be a valid UUIDv4",
    "any.required": "Variant ID is required",
  });

const cartId = Joi.string()
  .guid({ version: ["uuidv4"] })
  .required()
  .messages({
    "string.guid": "Cart ID must be a valid UUIDv4",
    "any.required": "Cart ID is required",
  });

export const getCartSchema = Joi.object({
  customer_id: customerId,
})
  .min(1)
  .required()
  .messages({
    "object.min": "Request body must contain at least one field",
    "any.required": "Request body is required",
  });

export const getAllCartsQuerySchema = Joi.object({
  customer_id: customerId.optional(),
  customerId: customerId.optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
}).oxor("customer_id", "customerId");

export const getCartByIdSchema = Joi.object({
  cartId,
});

export const cartItemParamsSchema = Joi.object({
  cartId,
  variantId,
});

export const addCartItemSchema = Joi.object({
  variant_id: variantId,
  customer_id: customerId,
});

export const updateCartItemSchema = Joi.object({
  quantity: Joi.number().integer().min(0).max(10).required().messages({
    "number.base": "Quantity must be a number",
    "number.integer": "Quantity must be an integer",
    "number.min": "Quantity cannot be less than 0",
    "number.max": "Quantity cannot be greater than 10",
    "any.required": "Quantity is required",
  }),
});

export const removeCartItemSchema = Joi.object({
  customer_id: customerId,
});

export const variantIdParamSchema = Joi.object({
  variantId,
});

