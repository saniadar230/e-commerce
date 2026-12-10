// Receive signup data
// Normalize email
// Hash password
// Inside withTransactionBEGIN
// Create customer
// Create credentials
// COMMIT

import withTransaction from "../../helperFunctions/withTransaction.js";
import { ConflictError, UnauthorizedError } from "../../helperFunctions/apiError.js";
import CustomerRepository from "../customers/customer.repository.js";
import AuthRepository from "./auth.repository.js";
import argon2 from "argon2";
import { generateAccessToken, generateRefreshToken, hashRefreshToken } from "../../helperFunctions/token.util.js";

// Return safe customer profile


export class AuthService {
    constructor(authRepository, customerRepository) {
        this.authRepository = authRepository
        this.customerRepository = customerRepository
    }


    async login({ email, password }) {
        const normalizeEmail = email.toLowerCase().trim()
        const loggedInUser = await this.authRepository.findByEmail(normalizeEmail)
        if (!loggedInUser) {
            throw new UnauthorizedError("Invalid email or password");
        }

        // verify the password
        const isPasswordValid = await argon2.verify(
            loggedInUser.password_hash,
            password
        )

        if (!isPasswordValid) {
            throw new UnauthorizedError("invalid email or password")
        }

        const accessToken = generateAccessToken(loggedInUser.id)
        const refreshToken = generateRefreshToken();

        const tokenHash = hashRefreshToken(refreshToken)
        const expiresAt = new Date(
            Date.now() + 7 * 24 * 60 * 60 * 1000
        )

        await this.authRepository.createRefreshSession(loggedInUser.id, tokenHash, expiresAt)

        return {
            accessToken,
            refreshToken,
            user: {
                id: loggedInUser.id,
                name: loggedInUser.name,
                email: loggedInUser.email,
                role: loggedInUser.role
            }
        }
    }

    // data -- incoming data from request
    async signup(data) {
        const normalizeEmail = data.email.toLowerCase().trim()

        // According to the official documentation, Argon2id is already the default, but we're specifying it explicitly.
        const passwordHash = await argon2.hash(data.password, {
            type: argon2.argon2id
        });

        // before creating credentials customer must exist
        // with transection --- recieves a callback fn
        // AuthService passes a callback to the helper.
        try {
            return await withTransaction(async (client) => {

                //    prepare the data
                const customerData = {
                    name: data.name,
                    email: normalizeEmail
                }
                // create customer
                const customer = await this.customerRepository.create(customerData, client)

                //  Create credentials using the returned customer ID
                const credentials = await this.authRepository.create(customer.id, passwordHash, client)

                return {
                    id: customer.id,
                    name: customer.name,
                    email: customer.email,
                    role: credentials.role,
                }
            })

        } catch (err) {
            if (
                err.code === "23505" &&
                err.constraint === "idx_customers_email_ci"
            ) {
                throw new ConflictError(
                    "Customer with this email already exists"
                );
            }

            throw err;
        }
    }

    // refresh token implementation ==============
    // revoke == cancel
    // rotation == cancel+issued the new
    // reads the refresh token from the httpOnly cookie
    async refresh(rawRefreshToken) {
        // if no token was sent -> throw UnauthorizedError
        if (!rawRefreshToken) {
            throw new UnauthorizedError("Refresh token is required")
        }
        const hashToken = hashRefreshToken(rawRefreshToken)

        const result = await withTransaction(async (client) => {
            //find the session by hash (any state: active, revoked, expired)
            const session = await this.authRepository.findRefreshSessionByHash(hashToken, client);

            if (!session) {
                return { error: "Invalid refresh token" };
            }

            //  already revoked but used again = THEFT(reuse detection) -> revoke ALL sessions of that customer
            // throwing an error inside withTransaction() would trigger a rollback, undoing the revocation of all sessions.
            if (session.revoked_at) {
                await this.authRepository.revokeAllSessionsForCustomer(session.customer_id, client);
                return { error: "Refresh token reuse detected" };
            }

            //  expired
            if (new Date(session.expires_at) <= new Date()) {
                return { error: "Refresh token expired" };
            }

            //  load the customer (if deleted becoms null)
            const user = await this.authRepository.findActiveIdentityById(session.customer_id, client);
            if (!user) {
                return { error: "User not found" };
            }

            // revoke the old session
            await this.authRepository.revokeRefreshSession(session.id, client)

            // new refresh token 
            const newRefreshToken = generateRefreshToken();
            const newTokenHash = hashRefreshToken(newRefreshToken)
            // sliding expiration: every rotation resets the 7-day window (intentional)
            const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

            // when token is generated create the refresh session -- save the new session
            await this.authRepository.createRefreshSession(user.id, newTokenHash, expiresAt, client)

            // generate the new access token 
            const accessToken = generateAccessToken(user.id)

            return {
                accessToken,
                refreshToken: newRefreshToken,
                user: { id: user.id, name: user.name, email: user.email, role: user.role }
            }
        })

        if (result.error) {
            throw new UnauthorizedError(result.error);
        }
        return result;
    }



    // logout --- only cares about refresh token 
    // idempotent behavoiur
    // It means repeating an operation produces the same intended final state.
    // Request	Database operation	           Response
    // First logout	Revoke token	             200
    // Second logout	Already revoked,     no change	200
    // Third logout	Already revoked,         no change	200
    async logout(rawRefreshToken) {
        if (typeof rawRefreshToken !== "string" || !rawRefreshToken) {
            throw new UnauthorizedError("Refresh token is required");
        }

        const tokenHash = hashRefreshToken(rawRefreshToken);

        await this.authRepository.revokeSessionByHash(tokenHash);
    }
}

// auth service is depandant on auth repo and customer repo
const authRepository = new AuthRepository()
const customerRepository = new CustomerRepository();

const authService = new AuthService(authRepository, customerRepository)

export default authService;