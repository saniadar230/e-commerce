import Joi from "joi";
import { baseListSchema, idSchema } from "../../schemas/common.js";

export const listQuerySchema = Joi.object(baseListSchema);
export const categoryIdParamSchema = idSchema;

export const createCategorySchema = Joi.object({
  parent_id: Joi.string().uuid().allow(null).default(null),
  name: Joi.string()
    .pattern(/^[a-zA-Z0-9 ''&-]+$/)
    .trim()
    .min(1)
    .max(100)
    .required(),
});

export const updateCategorySchema = Joi.object({
  name: Joi.string().trim().min(1).max(100),
}).min(1);
