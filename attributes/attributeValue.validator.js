// ========================== attribute value validator =======================

import Joi from "joi";

export const createAttributeValueSchema = Joi.object({
    attribute_id: Joi.number().integer().positive().required(),
    value: Joi.string().trim().min(1).max(100).required(),
});

export const updateAttributeValueSchema = Joi.object({
    value: Joi.string().trim().min(1).max(100).required(),
});

export const attributeValueIdParamSchema = Joi.object({
    id: Joi.number().integer().positive().required().max(2147483647),
});

export const listAttributeValueQuerySchema = Joi.object({
    attribute_id: Joi.number().integer().positive(),
    pageNo: Joi.number().integer().min(1).default(1),
    pageSize: Joi.number().integer().min(1).max(100).default(10),
});
