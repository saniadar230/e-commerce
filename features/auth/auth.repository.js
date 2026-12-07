// doesn't need to extend from base repo as auth repo has not common methods to the base repo

import pool from "../../db/db.js";

class AuthRepository {

    async create(customerId, passwordHash, client = pool) {
        const sql = `insert into customer_credentials (customer_id, password_hash)
        values ($1, $2)
        RETURNING customer_id, role`;

        const result = await client.query(sql, [customerId, passwordHash]);
        return result.rows[0];
    }
};

export default AuthRepository;