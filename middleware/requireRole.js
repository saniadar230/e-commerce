import { UnauthorizedError, ForbiddenError } from "../helperFunctions/apiError.js"

// closure === can access outer variable even after it stops the execution
// higher order function === a function that takes another function as an argument  ||  returns a function
// || don't need to fullfil both conditions -- one is enough for completeing the requirement of higher order function
function requireRole(...allowedRoles) {
    return (req, res, next) => {
        try {
            if (!req.auth) {
                throw new UnauthorizedError("Authentication required")
            }

            if (!allowedRoles.includes(req.auth.role)) {
                throw new ForbiddenError("Access denied")
            }

            next();
        }
        catch (err) {
            next(err)
        }
    }
}

// ...allowedRoles --- rest parameter == collects arguments into an arry
export const adminMiddleware = requireRole("admin")
export const customerMiddleware = requireRole("customer")
