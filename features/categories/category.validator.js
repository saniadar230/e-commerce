import Joi from "joi";
import { baseListSchema, idSchema } from "../../schemas/common.js";

const codeRegex = /^[a-zA-Z0-9_-]+$/;
const nameRegex = /^[a-zA-Z0-9 '&-]+$/;

const codeSchema = Joi.string()
  .pattern(codeRegex)
  .trim()
  .uppercase()
  .min(1)
  .max(30);
const nameSchema = Joi.string().pattern(nameRegex).trim().min(1).max(100);

export const listQuerySchema = Joi.object(baseListSchema);
export const categoryIdParamSchema = idSchema;

export const createCategorySchema = Joi.object({
  parent_id: Joi.string().uuid().allow(null).default(null),
  name: nameSchema.required(),
});

export const updateCategorySchema = Joi.object({
  name: nameSchema,
}).min(1);

export const csvRowSchema = Joi.object({
  code: codeSchema.required(),
  parent_code: codeSchema.optional().empty("").default(null),
  name: nameSchema.required(),
});
