import { describe, expect, it } from "vitest";
import { findInactiveUrls } from "../../backend/src/db/urls";
import { findOrCreateUser } from "../../backend/src/db/users";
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
    // Another officer's invite still works.
    await (await officer("Linus")).post(`/api/invites/${adas}/accept`).expect(200);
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

    // Nor by deleting it and making it again for themselves.
    await grace.delete("/api/urls/sunrise-zoom").expect(200);
    await make(grace, "sunrise-zoom").expect(409);
    await make(ada, "sunrise-zoom", clubId).expect(201);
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

  it("opens the same account when both emails are confirmed, every time", async () => {
    const first = await findOrCreateUser(db(), google);
    expect((await findOrCreateUser(db(), password)).id).toBe(first.id);
    expect((await findOrCreateUser(db(), password)).id).toBe(first.id);
    expect((await findOrCreateUser(db(), google)).id).toBe(first.id);
  });

  it("never opens an account with an unconfirmed email, but doesn't fail either", async () => {
    const first = await findOrCreateUser(db(), google);
    const stranger = await findOrCreateUser(db(), { ...password, emailVerified: false });
    expect(stranger.id).not.toBe(first.id);
    expect((await findOrCreateUser(db(), google)).id).toBe(first.id);
  });

  it("doesn't put someone in an account a stranger opened with their email", async () => {
    const stranger = await findOrCreateUser(db(), { ...password, emailVerified: false });
    const ada = await findOrCreateUser(db(), google);
    expect(ada.id).not.toBe(stranger.id);
  });

  it("joins up once an older account's email has been confirmed", async () => {
    const first = await findOrCreateUser(db(), { ...password, emailVerified: false });
    await findOrCreateUser(db(), password);
    expect((await findOrCreateUser(db(), google)).id).toBe(first.id);
  });
});
