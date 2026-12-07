// Receive signup data
// Normalize email
// Hash password
// Inside withTransactionBEGIN
// Create customer
// Create credentials
// COMMIT

import withTransaction from "../../helperFunctions/withTransaction.js";
import CustomerRepository from "../customers/customer.repository.js";
import AuthRepository from "./auth.repository.js";
import argon2 from "argon2";

// Return safe customer profile


export class AuthService {
    constructor(customerRepository, authRepository) {
        this.authRepository = authRepository
        this.customerRepository = customerRepository
    }

    async signup(data) {
        const normalizeEmail = data.email.toLowerCase().trim()
        const existingCustomer = await this.customerRepository.findByEmail(
            data.email
        );
        if (existingCustomer)
            throw new ConflictError("Customer with this email already exists");

        // According to the official documentation, Argon2id is already the default, but we're specifying it explicitly.

        const passwordHash = await argon2.hash(data.password, {
            type: argon2.argon2id
        });

        // before creating credentials customer must exist
        // with transection gives a callback fn
        return withTransaction(async (cleint) => {
            // create customer first
            this.customerRepository.create()
        })
    }
}

const customerRepository = new CustomerRepository();
const authRepository = new AuthRepository()
