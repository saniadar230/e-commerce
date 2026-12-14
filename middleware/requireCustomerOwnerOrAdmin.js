// problem IDOR/BOLA == insecure direct object reference/ broken object level authorization
// implementation 

// make sure 
//      Strict equality (===) fails if req.params.id is a string (e.g., "42",
//      Case sensitivity (UUIDs): If your IDs are UUIDs, normalize both with .toLowerCase()  
//      Different parameter names: This only checks req.params.id. If another route uses :customerId or passes the ID in req.body or req.query, this middleware won't catch it unless you pass the parameter name dynamically (
//      Sub-resources (e.g., /orders/:orderId): This pattern works great when the URL ID is the user's ID (like GET /customers/:id)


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
