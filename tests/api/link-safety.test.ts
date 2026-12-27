import Auth0Strategy from "passport-auth0";
import { afterEach, describe, expect, it, vi } from "vitest";
import { findInactiveUrls } from "../../backend/src/db/urls";
import { findOrCreateUser, UsedOtherSignInError } from "../../backend/src/db/users";
import { setupApi } from "./helpers";

const { api, db, loggedIn } = setupApi();

type Agent = Awaited<ReturnType<typeof loggedIn>>;
const officer = (name: string) => loggedIn({ id: `test|${name}`, displayName: name });
const idOf = async (agent: Agent) => (await agent.get("/api/auth/me")).body.id as string;
const invite = async (agent: Agent) =>
  (await agent.post("/api/clubs/sunrise/invites").expect(201)).body.token as string;
const make = (agent: Agent, customShortId: string, clubId?: string) =>
  agent.post("/api/urls").send({ originalUrl: "https://example.com", customShortId, clubId });

/** Ada's club, with the link sunrise-zoom, and Grace as its second officer. */
async function sharedClub() {
  const ada = await officer("Ada");
  const club = (await ada.post("/api/clubs").send({ name: "Sunrise", slug: "sunrise" })).body;
  await make(ada, "sunrise-zoom", club.id).expect(201);
  const grace = await officer("Grace");
  await grace.post(`/api/invites/${await invite(ada)}/accept`).expect(200);
  return { ada, grace, clubId: club.id as string };
}

describe("deleting someone's account", () => {
  it("keeps the club links they made, and deletes their personal ones", async () => {
    const { ada, grace } = await sharedClub();
    await make(ada, "adas-own").expect(201);
    await db().query("DELETE FROM users WHERE id = $1", [await idOf(ada)]);

    const left = (await grace.get("/api/urls").expect(200)).body;
    expect(left.map((u: { shortId: string }) => u.shortId)).toEqual(["sunrise-zoom"]);
    await api().get("/sunrise-zoom").expect(302);
    await api().get("/adas-own").expect(404);
    // Still found by the unused links report, though its maker is gone.
    const inactive = await findInactiveUrls(db(), new Date(Date.now() + 60_000));
    expect(inactive).toEqual([
      expect.objectContaining({ shortId: "sunrise-zoom", ownerEmail: null }),
    ]);
  });

  it("cancels the invites they made", async () => {
    const { ada, grace } = await sharedClub();
    const token = await invite(ada);
    await db().query("DELETE FROM users WHERE id = $1", [await idOf(ada)]);
    await (await officer("Linus")).post(`/api/invites/${token}/accept`).expect(404);
    expect((await grace.get("/api/clubs/sunrise")).body.invites).toEqual([]);
  });
});

describe("a removed officer", () => {
  it("can't come back with an invite they made earlier", async () => {
    const { ada, grace } = await sharedClub();
    const graces = await invite(grace);
    const adas = await invite(ada);
    await ada.delete(`/api/clubs/sunrise/members/${await idOf(grace)}`).expect(200);

    await grace.post(`/api/invites/${graces}/accept`).expect(404);
    await grace.post("/api/clubs/sunrise/invites").expect(404);
    // Nor with another officer's, which they may have seen.
    await grace.post(`/api/invites/${adas}/accept`).expect(404);
    await grace.post(`/api/invites/${await invite(ada)}/accept`).expect(200);
  });
});

describe("an officer who leaves", () => {
  it("leaves other officers' invites working, but not their own", async () => {
    const { ada, grace } = await sharedClub();
    const [adas, graces] = [await invite(ada), await invite(grace)];
    await ada.delete(`/api/clubs/sunrise/members/${await idOf(ada)}`).expect(200);
    const linus = await officer("Linus");
    await linus.post(`/api/invites/${adas}/accept`).expect(404);
    await linus.post(`/api/invites/${graces}/accept`).expect(200);
  });
});

describe("a club with several officers", () => {
  it("keeps its links: one officer can't take them", async () => {
    const { ada, grace, clubId } = await sharedClub();
    const own = (await grace.post("/api/clubs").send({ name: "Graces", slug: "graces" })).body;
    for (const target of [null, own.id]) {
      const res = await grace.patch("/api/urls/sunrise-zoom").send({ clubId: target }).expect(403);
      expect(res.body.message).toMatch(/stays with the club/);
    }
    // Saving other details along with the same club is fine.
    await grace.patch("/api/urls/sunrise-zoom").send({ clubId, title: "Zoom" }).expect(200);

    // Nor by removing everyone else first.
    await grace.delete(`/api/clubs/sunrise/members/${await idOf(ada)}`).expect(200);
    await grace.patch("/api/urls/sunrise-zoom").send({ clubId: null }).expect(403);

    // Nor by deleting it and making it again for themselves.
    await grace.delete("/api/urls/sunrise-zoom").expect(200);
    await make(grace, "sunrise-zoom").expect(409);
    await make(grace, "sunrise-zoom", clubId).expect(201);
  });
});

describe("a deleted link's name", () => {
  it("is kept for the person who had it", async () => {
    const ada = await officer("Ada");
    const mallory = await officer("Mallory");
    await make(ada, "visit-us").expect(201);
    await ada.delete("/api/urls/visit-us").expect(200);

    const res = await make(mallory, "Visit-Us").expect(409);
    expect(res.body.message).toMatch(/used before/);
    await make(ada, "visit-us").expect(201);
    // Live again: an ordinary taken name.
    expect((await make(mallory, "visit-us").expect(409)).body.message).toMatch(/already taken/);
  });

  it("stays kept after its owner's account is deleted", async () => {
    const ada = await officer("Ada");
    await make(ada, "visit-us").expect(201);
    await db().query("DELETE FROM users WHERE id = $1", [await idOf(ada)]);
    await make(await officer("Mallory"), "visit-us").expect(409);
  });
});

describe("click counts", () => {
  const clicks = async (agent: Agent) => (await agent.get("/api/urls")).body[0].clicks;

  it("leave out link previews and checks, which still get the destination", async () => {
    const ada = await officer("Ada");
    await make(ada, "visit-us").expect(201);
    for (const agent of [
      "WhatsApp/2.23.20.0 A",
      "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "TelegramBot (like TwitterBot)",
      "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
      "Mozilla/5.0 (Windows NT 6.1; WOW64) SkypeUriPreview Preview/0.5",
    ]) {
      const res = await api().get("/visit-us").set("User-Agent", agent).expect(302);
      expect(res.headers.location).toBe("https://example.com/");
    }
    await api().head("/visit-us").expect(302);
    expect(await clicks(ada)).toBe(0);
  });

  it("count people, including inside apps and on phones with bot-like names", async () => {
    const ada = await officer("Ada");
    await make(ada, "visit-us").expect(201);
    for (const agent of [
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36",
      "Mozilla/5.0 (Linux; Android 13; CUBOT KINGKONG 9) AppleWebKit/537.36 Chrome/130.0 Mobile",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 [FBAN/FBIOS;FBAV/480.0]",
    ])
      await api().get("/visit-us").set("User-Agent", agent).expect(302);
    await api().get("/visit-us").unset("User-Agent").expect(302);
    expect(await clicks(ada)).toBe(4);
  });
});

describe("signing in another way with the same email", () => {
  const email = "ada@example.com";
  const google = { auth0Id: "google-oauth2|1", displayName: "Ada", email, emailVerified: true };
  const password = { auth0Id: "auth0|2", displayName: "Ada", email, emailVerified: true };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("says which way was used before, instead of failing or joining the accounts", async () => {
    const first = await findOrCreateUser(db(), google);
    await expect(findOrCreateUser(db(), password)).rejects.toEqual(
      new UsedOtherSignInError("google"),
    );
    expect((await findOrCreateUser(db(), google)).id).toBe(first.id);
  });

  it("never lets a stranger's password login into an account, even if its email is confirmed", async () => {
    // The stranger signs up first; Ada confirms the email by mistake; then she uses Google.
    const stranger = await findOrCreateUser(db(), { ...password, emailVerified: false });
    await findOrCreateUser(db(), password);
    await expect(findOrCreateUser(db(), google)).rejects.toMatchObject({ method: "password" });
    expect((await findOrCreateUser(db(), password)).id).toBe(stranger.id);
  });

  it("doesn't let an unconfirmed email keep its real owner out", async () => {
    const stranger = await findOrCreateUser(db(), { ...password, emailVerified: false });
    const ada = await findOrCreateUser(db(), google);
    expect(ada.id).not.toBe(stranger.id);
    // Confirming later doesn't take the email from her account.
    expect((await findOrCreateUser(db(), password)).id).toBe(stranger.id);
    expect((await findOrCreateUser(db(), google)).id).toBe(ada.id);
  });

  it("puts a stranger out once the owner resets the password and logs in", async () => {
    const login = { id: password.auth0Id, displayName: "Ada", email, emailVerified: true };
    const stranger = await loggedIn(login);
    const other = await loggedIn({ id: "auth0|9", email: "g@example.com", emailVerified: true });
    // Any number of devices, until someone else's sign-in claims the email.
    await loggedIn(login);
    expect((await stranger.get("/api/auth/me")).body).not.toBeNull();

    await expect(findOrCreateUser(db(), google)).rejects.toMatchObject({ method: "password" });
    const ada = await loggedIn(login);
    expect((await stranger.get("/api/auth/me")).body).toBeNull();
    expect((await ada.get("/api/auth/me")).body).not.toBeNull();
    expect((await other.get("/api/auth/me")).body).not.toBeNull();
  });

  it("doesn't show an email address as someone's name", async () => {
    const joan = await findOrCreateUser(db(), { ...password, displayName: email });
    expect(joan.displayName).toBe(email.split("@")[0]);
    expect(joan.email).toBe(email);
  });

  it("goes back to the login page with the reason, logged out", async () => {
    vi.spyOn(Auth0Strategy.prototype, "authenticate").mockImplementation(function (
      this: Auth0Strategy,
    ) {
      (this as unknown as { fail(info: object): void }).fail({ used: "google" });
    });
    const res = await api().get("/api/auth/callback?code=x").expect(302);
    expect(res.headers.location).toMatch(/\/login\?used=google$/);
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("asks Auth0 to offer the choice again", async () => {
    const res = await api().get("/api/auth/login/choose").expect(302);
    expect(res.headers.location).toMatch(/prompt=login/);
    expect((await api().get("/api/auth/login").expect(302)).headers.location).not.toMatch(/prompt/);
  });
});
