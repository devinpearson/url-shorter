import type { Pool } from "pg";

export interface User {
  id: string;
  auth0Id: string;
  displayName: string;
  email: string | null;
  /** Each login ends the account's other sessions (see findOrCreateUser). */
  oneSession: boolean;
}

const COLUMNS = `id, auth0_id AS "auth0Id", display_name AS "displayName", email, one_session AS "oneSession"`;

export async function findUserById(pool: Pool, id: string): Promise<User | null> {
  const { rows } = await pool.query<User>(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

/**
 * The name others see. Auth0 uses the email address as the name of people who sign up with an email
 * and password; officers and invited people shouldn't see that, so keep the part before the @.
 */
const publicName = (name: string) => (/^[^@\s]+@[^@\s]+$/.test(name) ? name.split("@")[0] : name);

/** How someone signs in, as far as the login page needs to say it. */
export type SignInMethod = "google" | "password" | "other";

const methodOf = (auth0Id: string): SignInMethod => {
  if (auth0Id.startsWith("google-oauth2|")) return "google";
  return auth0Id.startsWith("auth0|") ? "password" : "other";
};

/** The confirmed email already has an account, opened by signing in another way. */
export class UsedOtherSignInError extends Error {
  constructor(readonly method: SignInMethod) {
    super("This email's account signs in another way");
  }
}

/**
 * Returns the user for this login, creating them the first time. Throws UsedOtherSignInError when
 * the email is confirmed and already has an account that signs in another way.
 *
 * The two are never joined automatically, even though both emails are confirmed: a stranger can
 * sign up with someone's email and a password of their own, and the owner may confirm the email
 * without thinking. An owner who is sent to such an account can reset its password by email, and
 * their next login puts out anyone still in it (one_session).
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
  const { auth0Id } = input;
  const displayName = publicName(input.displayName);
  const email = input.email || null;
  const verified = email !== null && input.emailVerified === true;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // One at a time per login and per email, so racing first logins make one user.
    await client.query("SELECT pg_advisory_xact_lock(1, hashtext($1))", [auth0Id]);
    if (email) await client.query("SELECT pg_advisory_xact_lock(2, hashtext($1))", [email]);

    const known = await client.query<User>(`SELECT ${COLUMNS} FROM users WHERE auth0_id = $1`, [
      auth0Id,
    ]);
    let user = known.rows[0];
    if (user && verified && user.email === email) {
      // Confirmed since the last login. Skipped if another account already has this email.
      await client.query(
        `UPDATE users SET email_verified = true
         WHERE id = $1 AND NOT email_verified
           AND NOT EXISTS (SELECT 1 FROM users WHERE email = $2 AND email_verified)`,
        [user.id, email],
      );
    }
    if (!user) {
      if (verified) {
        const { rows } = await client.query<User>(
          `SELECT ${COLUMNS} FROM users WHERE email = $1 AND email_verified`,
          [email],
        );
        if (rows[0]) {
          await client.query("UPDATE users SET one_session = true WHERE id = $1", [rows[0].id]);
          await client.query("COMMIT");
          throw new UsedOtherSignInError(methodOf(rows[0].auth0Id));
        }
      }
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

/** Logs an account out everywhere except the session with this id. */
export async function endOtherSessions(pool: Pool, userId: string, sessionId: string) {
  await pool.query("DELETE FROM session WHERE sess->'passport'->>'user' = $1 AND sid <> $2", [
    userId,
    sessionId,
  ]);
}
