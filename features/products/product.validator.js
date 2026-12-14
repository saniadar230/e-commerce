import Joi from "joi";

export const createProductSchema = Joi.object({
  name: Joi.string().trim().min(1).max(255).required(),
  category_id: Joi.string().uuid().required(),
  description: Joi.string()
    .min(3)
    .max(500)
    .trim()
    .allow(null, "")
    .default(null),
  price: Joi.number().positive().required(),
  image_url: Joi.string()
    .trim()
    .uri({ scheme: ["http", "https"] })
    .max(2048)
    .allow(null, "")
    .default(null),
});

export const updateProductSchema = Joi.object({
  name: Joi.string().trim().min(1).max(255),
  category_id: Joi.string().uuid(),
  description: Joi.string().trim().allow(null, ""),
  price: Joi.number().positive().optional(),
  image_url: Joi.string()
    .trim()
    .uri({ scheme: ["http", "https"] })
    .max(2048)
    .allow(null, ""),
}).min(1);

export const productIdParamSchema = Joi.object({
  id: Joi.string().uuid().required(),
});

export const listProductsQuerySchema = Joi.object({
  pageNo: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(10),
  search: Joi.string().trim().max(100).allow(null, ""),
  category_id: Joi.string().uuid(),
});

export const csvRowSchema = Joi.object({
  product_name: Joi.string().trim().min(1).max(255).required(),
  category_name: Joi.string().trim().min(1).max(100).required(),
  description: Joi.string()
    .trim()
    .min(3)
    .max(500)
    .allow(null, "")
    .default(null),
  image_url: Joi.string()
    .trim()
    .uri({ scheme: ["http", "https"] })
    .max(2048)
    .allow(null, "")
    .default(null),
  base_price: Joi.number()
    .positive()
    .precision(2)
    .max(9999999999999999.99)
    .required(),
  variant_price: Joi.number().min(0).precision(2).max(99999999.99).required(),
  quantity: Joi.number().integer().min(0).max(2147483647).default(0),
  attributes: Joi.string().trim().min(3).max(1000).required(),
});
