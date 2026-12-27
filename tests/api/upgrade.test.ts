import { cp, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { expect, it } from "vitest";
import { migrate } from "../../backend/src/db/migrate";
import { createPool } from "../../backend/src/db/pool";

const MIGRATIONS = path.join(__dirname, "../../backend/migrations");

it("005 and 006 upgrade a database that's already in use", async () => {
  const before = await mkdtemp(path.join(tmpdir(), "migrations-"));
  for (const file of await readdir(MIGRATIONS))
    if (file < "005") await cp(path.join(MIGRATIONS, file), path.join(before, file));
  const pg = await PGlite.create();
  const server = new PGLiteSocketServer({ db: pg, host: "127.0.0.1", port: 0 });
  await server.start();
  const pool = createPool(`postgres://postgres@${server.getServerConn()}/postgres`, 1);
  try {
    await migrate(pool, before);
    await pool.query(`
      INSERT INTO users (auth0_id, display_name, email) VALUES
        ('google-oauth2|1', 'Ada', 'ada@example.com'), ('auth0|2', 'Grace', 'grace@example.com'),
        ('google-oauth2|3', 'Linus', NULL), ('auth0|4', 'joan@example.com', 'joan@example.com'),
        ('google-oauth2|5', 'Meet me @ noon', NULL);
      INSERT INTO clubs (slug, name) VALUES ('sunrise', 'Sunrise');
      INSERT INTO club_members (club_id, user_id)
        SELECT c.id, u.id FROM clubs c, users u WHERE u.display_name = 'Ada';
      INSERT INTO urls (short_id, original_url, user_id, club_id)
        SELECT 'sunrise-zoom', 'https://example.com', u.id, c.id FROM clubs c, users u
        WHERE u.display_name = 'Ada';
      INSERT INTO club_invites (club_id, token_hash, created_by, expires_at)
        SELECT c.id, u.display_name, u.id, now() + interval '1 day' FROM clubs c, users u
        WHERE u.display_name IN ('Ada', 'Grace');`);

    expect(await migrate(pool)).toEqual(["005_link_safety.sql", "006_no_emails_as_names.sql"]);

    // An email address used as a name is cut short; other names aren't touched.
    const names = await pool.query("SELECT display_name AS name FROM users ORDER BY auth0_id");
    expect(names.rows.map((r) => r.name)).toEqual([
      "Grace",
      "joan",
      "Ada",
      "Linus",
      "Meet me @ noon",
    ]);

    const users = await pool.query("SELECT display_name FROM users WHERE email_verified");
    expect(users.rows).toEqual([{ display_name: "Ada" }]);
    // Grace isn't an officer any more, so her unused invite goes.
    const invites = await pool.query("SELECT token_hash FROM club_invites");
    expect(invites.rows).toEqual([{ token_hash: "Ada" }]);
    await pool.query("DELETE FROM users WHERE display_name = 'Ada'");
    const urls = await pool.query("SELECT short_id, user_id FROM urls");
    expect(urls.rows).toEqual([{ short_id: "sunrise-zoom", user_id: null }]);
  } finally {
    await pool.end();
    await server.stop();
    await pg.close();
    await rm(before, { recursive: true });
  }
}, 30_000); // starts its own database
