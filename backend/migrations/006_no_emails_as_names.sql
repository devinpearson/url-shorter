-- Auth0 gives people who sign up with an email and password their email address as their name, and
-- other officers and invited people see names. Keep only the part before the @, as findOrCreateUser
-- now does for new accounts. The address itself stays in users.email.
UPDATE users SET display_name = split_part(display_name, '@', 1)
WHERE display_name ~ '^[^@[:space:]]+@[^@[:space:]]+$';
