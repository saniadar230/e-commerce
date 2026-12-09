// Auth repository: only DB queries here. No business logic, no token creation.
// Every method accepts an optional `client` so the service can run
// several queries inside ONE transaction (BEGIN / COMMIT).
// Doesn't extend the base repo because it has no methods in common with it.

import pool from "../../db/db.js";

class AuthRepository {
    // -- login
    async findByEmail(email, client = pool) {
        // join between credentials_table and customer table
        const sql = `select c.id, c.name, c.email, cc.role, cc.password_hash
                    from customer_credentials cc inner join customers c
                    on c.id = cc.customer_id where LOWER(c.email) = $1 AND c.is_deleted=false`;

        const result = await client.query(sql, [email]);
        return result.rows[0] ?? null;
    }

    // -- sign up

    async create(customerId, passwordHash, client = pool) {
        const sql = `insert into customer_credentials (customer_id, password_hash)
        values ($1, $2)
        RETURNING customer_id, role`;

        const result = await client.query(sql, [customerId, passwordHash]);
        return result.rows[0] ?? null;
    }



    // --------- refresh token implementation
    // step-1 __  login == save a new refresh token
    // step-2 __  refresh == find a valid token 
    // step-3 __  rotation (replacing the refresh token with a new one every time you use it) == revoke the old token
    // step-4 __ logout == same as step-3 (revoke one token) 



    // step-1 __  login == save a new refresh token
    // store the hash of a refresh token never the raw one
    async createRefreshSession(customerId, tokenHash, expiresAt, client = pool) {
        const sql = `insert into 
                    refresh_sessions (customer_id, token_hash, expires_at)
                    values($1, $2, $3) RETURNING id, customer_id, expires_at`

        const result = await client.query(sql, [customerId, tokenHash, expiresAt])
        return result.rows[0];
    }

    // step-2 __  refresh == find a valid token 
    // after finding the session, load the customer to build a new access token
    // Returns null if the customer was deleted in the meantime.
    async findActiveIdentityById(customerId, client = pool) {
        const sql = `select c.id, c.name, c.email, cc.role
                    from customer_credentials cc inner join customers c
                    on c.id = cc.customer_id where c.id = $1 AND c.is_deleted=false `

        const result = await client.query(sql, [customerId]);
        return result.rows[0] ?? null;
    }

    // step-2 __ continues ==== REFRESH: find a session that is still usable
    // (not revoked, not expired). Returns null otherwise.
    // Returns null if missing, revoked or expired.
    async findActiveRefreshSession(tokenHash, client = pool) {
        const sql = `
        select id, customer_id, expires_at
        from refresh_sessions
        where token_hash = $1
          AND revoked_at IS NULL
          AND expires_at > NOW()
        FOR UPDATE
    `;

        const result = await client.query(sql, [tokenHash]);

        return result.rows[0] ?? null;
    }

    // step-3/4 __  rotation (replacing the refresh token with a new one every time you use it) == revoke the old token
    // this method is for both step-3 and step-4
    // revoke == mark the session cancelled
    async revokeRefreshSession(sessionId, client = pool) {
        const sql = `update refresh_sessions 
                     set revoked_at = NOW()
                     where id = $1  AND revoked_at IS NULL
                     RETURNING id`

        const result = await client.query(sql, [sessionId]);
        return result.rows[0] ?? null;
    }

    // revoke session
    async revokeSessionByHash(tokenHash, client = pool) {
        const sql = `
        UPDATE refresh_sessions
        SET revoked_at = NOW()
        WHERE token_hash = $1
          AND revoked_at IS NULL
    `;

        const result = await client.query(sql, [tokenHash]);

        return result.rowCount;
    }


    // revoke all sessions for customers
    async revokeAllSessionsForCustomer(customerId, client = pool) {
        const sql = `update refresh_sessions 
                     set revoked_at = NOW()
                     where customer_id = $1
                     AND revoked_at IS NULL`

        const result = await client.query(sql, [customerId]);
        return result.rowCount;
    }


    // find a session by token hash, with NO filters.
    // Unlike findActiveRefreshSession, this also returns revoked / expired sessions.

    // two requests can't use the same token at once
    async findRefreshSessionByHash(tokenHash, client = pool) {
        const sql = `select id, customer_id, revoked_at, expires_at
                 from refresh_sessions
                 where token_hash = $1 FOR UPDATE`;

        const result = await client.query(sql, [tokenHash]);
        return result.rows[0] ?? null;
    }

};

export default AuthRepository;