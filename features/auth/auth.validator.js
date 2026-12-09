import Joi from "joi";

export const signupSchema = Joi.object({
    name: Joi.string().trim().min(2).max(150).pattern(/^[\p{L}\p{M}]+(?:[ '\-][\p{L}\p{M}]+)*$/u).required().messages({
        "string.pattern.base": "Name must contain valid letters"
    }),
    email: Joi.string().trim().lowercase().email().max(255).required(),

    password: Joi.string().min(8).max(128).required().strict(),
    role: Joi.forbidden(),
    id: Joi.forbidden()

}).unknown(false);


export const loginSchema = Joi.object({
    email: Joi.string().trim().lowercase().email().max(255).required(),

    password: Joi.string().max(128).required().strict()
}).unknown(false);