import { Router } from "express";
import type { AuthenticateCallback, AuthenticateOptions } from "passport";
import type { SignInMethod } from "../db/users";
import type { createPassport } from "../passport";

const frontendUrl = (path = "/") => `${process.env.ORIGIN ?? ""}${path}`;

export function authRouter(passport: ReturnType<typeof createPassport>) {
  const router = Router();

  // Start Auth0 login
  const scope = "openid profile email";
  router.get("/login", passport.authenticate("auth0", { scope }));
  // The same, but always asking how to sign in. Without this, Auth0 remembers the last way and
  // goes straight through with it.
  router.get(
    "/login/choose",
    passport.authenticate("auth0", { scope, prompt: "login" } as AuthenticateOptions),
  );

  // Auth0 callback
  router.get("/callback", (req, res, next) => {
    const finish: AuthenticateCallback = (err, user, info) => {
      if (err) return next(err);
      if (!user) {
        // Cancelled, or an account that signs in another way: "google", "password" or "other".
        const used = (info as { used?: SignInMethod } | undefined)?.used;
        return res.redirect(frontendUrl(used ? `/login?used=${used}` : "/login"));
      }
      req.login(user, (loginErr) => {
        if (loginErr) return next(loginErr);
        res.redirect(frontendUrl("/")); // Redirect to frontend after login
      });
    };
    passport.authenticate("auth0", finish)(req, res, next);
  });

  // Logout
  router.get("/logout", (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      req.session.destroy(() => {
        res.clearCookie("connect.sid");
        res.redirect(frontendUrl("/"));
      });
    });
  });

  // Get current user. Logged out is a normal state, not an error: answer 200 with null
  // so browsers don't log a failed request on every page load.
  router.get("/me", (req, res) => {
    if (!req.user) {
      res.json(null);
      return;
    }
    const { id, displayName, email } = req.user;
    res.json({ id, displayName, email });
  });

  return router;
}
