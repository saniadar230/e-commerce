import argon2 from "argon2";
import pool from "../db/db.js";
import withTransaction from "../helperFunctions/withTransaction.js";

const ADMIN_NAME = "Super Admin";
const ADMIN_EMAIL = "superadmin@example.com";
const ADMIN_PASSWORD = "SuperAdmin-Local-2026!q7M4vR9xK2pL8sN6";

async function main() {
  const passwordHash = await argon2.hash(ADMIN_PASSWORD, {
    type: argon2.argon2id,
  });

  try {
    await withTransaction(async (client) => {
      const existing = await client.query(
        `SELECT id FROM customers
         WHERE LOWER(email) = $1 AND is_deleted = false
         FOR UPDATE`,
        [ADMIN_EMAIL]
      );

      if (existing.rowCount > 0) {
        throw new Error("An active customer with this email already exists.");
      }

      const customer = await client.query(
        `INSERT INTO customers (name, email)
         VALUES ($1, $2)
         RETURNING id`,
        [ADMIN_NAME, ADMIN_EMAIL]
      );

      await client.query(
        `INSERT INTO customer_credentials (customer_id, password_hash, role)
         VALUES ($1, $2, 'admin')`,
        [customer.rows[0].id, passwordHash]
      );
    });

    console.log("Admin account created.");
    console.log(`Email (username): ${ADMIN_EMAIL}`);
    console.log(`Password: ${ADMIN_PASSWORD}`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`Admin creation failed: ${error.message}`);
  process.exitCode = 1;
});
