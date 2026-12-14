import "dotenv/config"
import argon2 from "argon2"
import pool from "../db/db.js"
import withTransaction from "../helperFunctions/withTransaction.js";


// create admin
async function createAdmin() {
    // read admin credentials from env

    try {
        const name = process.env.ADMIM_NAME?.trim();
        const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
        const password = process.env.ADMIN_PASSWORD;

        // validate credentials 
        if (!name || !email || !password) {
            throw new Error("admin credentials are required")
        }

        // hash password
        const passwordHash = await argon2.hash(password, {
            type: argon2.argon2id
        })

        // create admin inside a transaction
        // 4. Create admin inside a transaction
        const admin = await withTransaction(async (client) => {

            const result = await client.query(
                `INSERT INTO customers (name, email)
                 VALUES ($1, $2)
                 RETURNING id, name, email`,
                [name, email]
            );

            const customer = result.rows[0];

            await client.query(
                `INSERT INTO customer_credentials
                 (customer_id, password_hash, role)
                 VALUES ($1, $2, $3)`,
                [customer.id, passwordHash, "admin"]
            );

            return customer;
        });

        console.log("Admin created successfully:", admin);

    } catch (error) {
        console.error("Admin creation failed:", error.message);
        process.exitCode = 1;

    } finally {
        await pool.end();
    }

}


createAdmin()