import type { NextFunction, Request } from "express";
import type { Pool } from "pg";
import { endOtherSessions, type User } from "./db/users";

/** Starts a new session for the user, ending the account's others if it may only have one. */
export function logIn(pool: Pool, req: Request, user: User, next: NextFunction, done: () => void) {
  req.login(user, (err) => {
    if (err) return next(err);
    if (!user.oneSession) return done();
    endOtherSessions(pool, user.id, req.sessionID).then(done, next);
  });
}
