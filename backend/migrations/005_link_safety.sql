-- Keeps a club's links with the club when a person goes, and printed names out of strangers' hands.

-- A link's maker can go while the club keeps the link, so user_id becomes optional.
ALTER TABLE urls ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE urls DROP CONSTRAINT urls_user_id_fkey;
ALTER TABLE urls ADD CONSTRAINT urls_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL;

-- Deleting an account, by the app or by hand, takes the person's own links and their unused
-- invites with it, and leaves club links alone.
CREATE FUNCTION delete_personal_data() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM urls WHERE user_id = OLD.id AND club_id IS NULL;
  DELETE FROM club_invites WHERE created_by = OLD.id AND used_at IS NULL;
  RETURN OLD;
END $$;

CREATE TRIGGER users_delete_personal_data BEFORE DELETE ON users
  FOR EACH ROW EXECUTE FUNCTION delete_personal_data();

-- Unused invites left behind by officers who have already gone.
DELETE FROM club_invites i
WHERE i.used_at IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM club_members m WHERE m.club_id = i.club_id AND m.user_id = i.created_by
  );

-- Names of deleted links. Old posters may still show them, so only the club or person who had
-- one can use it again. To release a name for anyone, delete its row here.
CREATE TABLE retired_names (
  short_id   text PRIMARY KEY,
  -- One of these says who may use the name again; neither once they are gone.
  club_id    uuid REFERENCES clubs (id) ON DELETE SET NULL,
  user_id    uuid REFERENCES users (id) ON DELETE SET NULL,
  retired_at timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION retire_name() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO retired_names (short_id, club_id, user_id)
  VALUES (OLD.short_id, OLD.club_id, CASE WHEN OLD.club_id IS NULL THEN OLD.user_id END)
  ON CONFLICT (short_id) DO UPDATE
    SET club_id = excluded.club_id, user_id = excluded.user_id, retired_at = now();
  RETURN NULL;
END $$;

CREATE TRIGGER urls_retire_name AFTER DELETE ON urls
  FOR EACH ROW EXECUTE FUNCTION retire_name();

-- One person can sign in more than one way (Google one day, a password the next). Extra ways in
-- are kept here; users.auth0_id stays the first one. Accounts are only joined when both have a
-- confirmed email, so nobody gets into an account by typing its email address.
CREATE TABLE user_identities (
  auth0_id   text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX user_identities_user_id_idx ON user_identities (user_id);

ALTER TABLE users ADD COLUMN email_verified boolean NOT NULL DEFAULT false;
-- Google confirms its accounts' emails. Others are marked the next time they log in.
UPDATE users SET email_verified = true
WHERE auth0_id LIKE 'google-oauth2|%' AND email IS NOT NULL;

ALTER TABLE users DROP CONSTRAINT users_email_key;
CREATE UNIQUE INDEX users_verified_email_key ON users (email) WHERE email_verified;
