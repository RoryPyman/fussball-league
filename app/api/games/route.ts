import { env } from "cloudflare:workers";
import { valid, key } from "../../../lib/league.mjs";
import { verifiedIdentity } from "../../../lib/identity.mjs";
export const dynamic = "force-dynamic";
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const clean = (s: unknown) =>
  typeof s === "string" ? s.trim().replace(/\s+/g, " ") : "";
const usable = (name: string) =>
  !!name && name.length <= 32 && !name.includes("@");

async function access(req: Request) {
  const preview =
    env.LOCAL_PREVIEW === "true" &&
    ["localhost", "127.0.0.1"].includes(new URL(req.url).hostname);
  let user =
    req.headers.get("oai-authenticated-user-id") || (preview ? "local" : "");
  let email = (
    req.headers.get("oai-authenticated-user-email") ||
    (preview ? "owner@example.test" : "")
  ).toLowerCase();
  const projectId = env.FIREBASE_PROJECT_ID;
  const apiKey = env.FIREBASE_API_KEY;
  const appId = env.FIREBASE_APP_ID;
  const config =
    projectId && apiKey && appId
      ? {
          projectId,
          apiKey,
          appId,
          authDomain: projectId + ".firebaseapp.com",
          googleSignIn: env.FIREBASE_GOOGLE_SIGN_IN === "true",
        }
      : undefined;
  let external = false;
  if (!user || !email) {
    const token = req.headers.get("X-League-Auth");
    const identity =
      token && config
        ? await verifiedIdentity(token, config.projectId).catch(() => null)
        : null;
    if (!identity)
      return { status: "guest", admin: false, email: "", user: "", config };
    ({ user, email } = identity);
    external = true;
  }
  const admin = email === env.ADMIN_EMAIL?.toLowerCase();
  const invited = env.INVITED_EMAIL?.toLowerCase();
  for (const addr of [
    admin ? email : null,
    invited && (admin || email === invited) ? invited : null,
  ]) {
    if (addr)
      await env.DB.prepare(
        "INSERT OR IGNORE INTO members VALUES (?,'approved',?)",
      )
        .bind(addr, Date.now())
        .run();
  }
  const status = admin
    ? "approved"
    : (await env.DB.prepare("SELECT status FROM members WHERE email=?")
        .bind(email)
        .first<string>("status")) || "new";
  // Use the same author across providers. Keep the native ID for pre-existing games.
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(email),
  );
  const author =
    "member:" +
    Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
  return { user, author, email, admin, status, external };
}
export async function GET(req: Request) {
  const { user, author, ...me } = await access(req);
  const approved = me.status === "approved";
  const members = me.admin
    ? (
        await env.DB.prepare(
          "SELECT m.email,m.status,m.updated,r.name FROM members m LEFT JOIN roster r ON m.email=r.email ORDER BY m.updated DESC",
        ).all()
      ).results
    : [];
  const roster = approved
    ? (
        await env.DB.prepare(
          "SELECT name FROM roster JOIN members USING (email) WHERE status='approved' ORDER BY name_key",
        ).all<{ name: string }>()
      ).results.map((r) => r.name)
    : [];
  const { results } = await env.DB.prepare(
    "SELECT id,played,players,a,b,? AND author IN (?,?) AS mine FROM games ORDER BY played,rowid",
  )
    .bind(+approved, user, author ?? "")
    .all();
  return reply({
    ...me,
    members,
    roster,
    games: results.map((g) => ({
      ...g,
      players: JSON.parse(String(g.players)),
    })),
  });
}
export async function POST(req: Request) {
  if (req.headers.get("content-type") !== "application/json")
    return reply({}, 403);
  const { user, author, email, status, admin } = await access(req);
  if (!user) return reply({}, 403);
  const g = await req.json<any>().catch(() => null);
  if (!g) return reply({}, 400);
  if (g.action === "join" && status === "new") {
    await env.DB.prepare("INSERT OR IGNORE INTO members VALUES (?,'pending',?)")
      .bind(email, Date.now())
      .run();
    return reply({});
  }
  if (status !== "approved") return reply({}, 403);
  if (g.action === "membership") {
    if (
      !admin ||
      typeof g.email !== "string" ||
      g.email === email ||
      !["approved", "declined"].includes(g.status)
    )
      return reply({}, 403);
    await env.DB.prepare("UPDATE members SET status=?,updated=? WHERE email=?")
      .bind(g.status, Date.now(), g.email)
      .run();
    return reply({});
  }
  if (g.action === "name") {
    if (!admin || typeof g.email !== "string") return reply({}, 403);
    const name = clean(g.name);
    if (!usable(name))
      return reply(
        {
          error:
            "Use a player name of up to 32 characters, without an email address.",
        },
        400,
      );
    // Keep display names stable once a game has been recorded against them.
    const result = await env.DB.prepare(
      `INSERT OR IGNORE INTO roster (email,name,name_key)
    SELECT email,?,? FROM members WHERE email=? AND status='approved' AND NOT EXISTS (SELECT 1 FROM roster WHERE name_key=? AND email<>?)
    ON CONFLICT(email) DO UPDATE SET name=excluded.name,name_key=excluded.name_key
    WHERE NOT EXISTS (SELECT 1 FROM games,json_each(games.players) AS player WHERE player.value=roster.name)`,
    )
      .bind(name, key(name), g.email, key(name), g.email)
      .run();
    if (!result.meta.changes)
      return reply(
        {
          error:
            "That name is taken, the member is inactive or the player already has results.",
        },
        409,
      );
    return reply({});
  }
  if (typeof g.id !== "string") return reply({}, 400);
  if (g.remove) {
    const result = await env.DB.prepare(
      "DELETE FROM games WHERE id=? AND (author IN (?,?) OR ?=1)",
    )
      .bind(g.id, user, author, +admin)
      .run();
    return reply({}, result.meta.changes ? 200 : 404);
  }
  if (!valid(g, Date.now())) return reply({}, 400);
  // Check the entire lineup and membership at the instant of insertion.
  const result = await env.DB.prepare(
    `INSERT OR IGNORE INTO games (id,played,players,a,b,author)
    SELECT ?,?,?,?,?,?
    WHERE EXISTS (SELECT 1 FROM members WHERE email=? AND status='approved')
    AND (SELECT count(*) FROM roster JOIN members USING(email)
      WHERE status='approved' AND name IN (SELECT value FROM json_each(?)))=?`,
  )
    .bind(
      g.id,
      g.played,
      JSON.stringify(g.players),
      g.a,
      g.b,
      author,
      email,
      JSON.stringify(g.players),
      g.players.length,
    )
    .run();
  if (!result.meta.changes) {
    const saved = await env.DB.prepare(
      "SELECT id FROM games WHERE id=? AND author IN (?,?)",
    )
      .bind(g.id, user, author)
      .first("id");
    if (!saved)
      return reply(
        { error: "Choose every player from the current approved roster." },
        409,
      );
  }
  return reply({});
}
