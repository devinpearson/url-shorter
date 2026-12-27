import type { Pool, PoolClient } from "pg";

export interface User {
  id: string;
  auth0Id: string;
  displayName: string;
  email: string | null;
}

const COLUMNS = `id, auth0_id AS "auth0Id", display_name AS "displayName", email`;

export async function findUserById(pool: Pool, id: string): Promise<User | null> {
  const { rows } = await pool.query<User>(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

/**
 * Returns the user for this login, creating them the first time. Someone who signs in another
 * way (a password instead of Google) gets the same account if Auth0 has confirmed the email both
 * times. Without that, they get a separate account: an unconfirmed email proves nothing about
 * who is logging in.
 */
export async function findOrCreateUser(
  pool: Pool,
  input: {
    auth0Id: string;
    displayName: string;
    email?: string | null;
    emailVerified?: boolean;
  },
): Promise<User> {
  const { auth0Id, displayName } = input;
  const email = input.email || null;
  const verified = email !== null && input.emailVerified === true;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // One at a time per login and per email, so racing first logins make one user.
    await client.query("SELECT pg_advisory_xact_lock(1, hashtext($1))", [auth0Id]);
    if (email) await client.query("SELECT pg_advisory_xact_lock(2, hashtext($1))", [email]);

    let user = await findByIdentity(client, auth0Id);
    if (user && verified && user.email === email) {
      // Confirmed since the last login. Skipped if another account already has this email.
      await client.query(
        `UPDATE users SET email_verified = true
         WHERE id = $1 AND NOT email_verified
           AND NOT EXISTS (SELECT 1 FROM users WHERE email = $2 AND email_verified)`,
        [user.id, email],
      );
    }
    if (!user && verified) {
      const { rows } = await client.query<User>(
        `SELECT ${COLUMNS} FROM users WHERE email = $1 AND email_verified`,
        [email],
      );
      user = rows[0];
      if (user) {
        await client.query("INSERT INTO user_identities (auth0_id, user_id) VALUES ($1, $2)", [
          auth0Id,
          user.id,
        ]);
      }
    }
    if (!user) {
      const { rows } = await client.query<User>(
        `INSERT INTO users (auth0_id, display_name, email, email_verified)
         VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
        [auth0Id, displayName, email, verified],
      );
      user = rows[0];
    }
    await client.query("COMMIT");
    return user;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function findByIdentity(client: PoolClient, auth0Id: string): Promise<User | undefined> {
  const { rows } = await client.query<User>(
    `SELECT ${COLUMNS} FROM users
     WHERE auth0_id = $1 OR id = (SELECT user_id FROM user_identities WHERE auth0_id = $1)`,
    [auth0Id],
  );
  return rows[0];
}
