import Joi from "joi";

export const uuidSchema = Joi.string()
  .guid({ version: ["uuidv4"] })
  .messages({
    "string.base": "ID must be a string",
    "string.guid": "ID must be a valid UUIDv4",
    "any.required": "ID is required",
  });

export const idSchema = Joi.object({
  id: uuidSchema.required(),
});

export const baseListSchema = {
  pageNo: Joi.number().positive().min(1).default(1).messages({
    "number.base": "Page number must be a number",
    "number.positive": "Page number must be positive",
    "number.min": "Page number must be at least 1",
  }),
  pageSize: Joi.number().valid(5, 10, 15, 20, 25, 30).default(10).messages({
    "number.base": "Page size must be a number",
    "any.only": "Page size must be one of 5, 10, 15, 20, 25, or 30",
  }),
  sortBy: Joi.string().trim().uppercase().valid("ASC", "DESC").messages({
    "string.base": "Sort By must be a string",
    "any.only": "Sort by must be one of asc or desc",
  }),
};

export const getListSchema = Joi.object({
  ...baseListSchema,
  search: Joi.string().trim().min(1).max(100).allow("").optional().messages({
    "string.base": "Search must be a string",
    "string.min": "Search must be atleast 1 character",
    "string.max": "Search cannot be more than 100 characters",
  }),
});
