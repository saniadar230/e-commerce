
import Joi from "joi"
import { UnauthorizedError } from "../helperFunctions/apiError.js";
import { verifyAccessToken } from "../helperFunctions/token.util.js";
import AuthRepository from "../features/auth/auth.repository.js";

const authRepository = new AuthRepository();

export const requireAuth = async (req, res, next) => {
    try {
        // Extract and validate authorization header
        const authorization = req.headers.authorization
        if (!authorization) {
            throw new UnauthorizedError("access token is required")
        }

        // Extract token
        const [scheme, token] = authorization.split(" ");

        if (scheme.toLowerCase() !== "bearer" || !token) {
            throw new UnauthorizedError("Invalid authorization header");
        }

        // Verify token
        let payload;
        try {
            payload = verifyAccessToken(token)

        } catch (err) {
            if (["TokenExpiredError", "JsonWebTokenError", "NotBeforeError"].includes(err.name)) {
                throw new UnauthorizedError("Invalid or expired token");
            }
            throw err;
        }

        // Validate customer UUID
        const { error } = Joi.string()
            .guid({ version: ["uuidv4"] })
            .required()
            .validate(payload?.sub);

        if (error) {
            throw new UnauthorizedError("Invalid token identity");
        }

        // Retrieve active customer
        const customer = await authRepository.findActiveIdentityById(
            payload.sub
        );

        if (!customer) {
            throw new UnauthorizedError("Account is not active");
        }

        // request auth has  c.id, c.name, c.email, cc.role --- cc is credential table
        // Attach customer to req.auth
        req.auth = customer;

        // Call next()
        next()

    } catch (err) {
        next(err);
    }
};