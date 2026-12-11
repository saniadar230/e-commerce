import { UnauthorizedError, ForbiddenError } from "../helperFunctions/apiError.js";

export const requireCustomerOwnerOrAdmin = (req, res, next) => {
    // check if user is authenticated
    if (!req.auth) {
        throw new UnauthorizedError("Authentication required")
    }

    // check if user is an admin let them pass through
    if (req.auth.role === "admin") {
        return next()
    }

    // If the id in the URL is their own, let them through
    if (req.params.id === req.auth.id) {
        return next()
    }

    throw new ForbiddenError("you don't have permission to access this customer")
}
