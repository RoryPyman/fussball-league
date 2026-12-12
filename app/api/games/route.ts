import { env } from "cloudflare:workers";
import { valid } from "../../../lib/league.mjs";
export const dynamic = "force-dynamic";
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
async function access(req: Request) {
  const preview =
    env.LOCAL_PREVIEW === "true" &&
    ["localhost", "127.0.0.1"].includes(new URL(req.url).hostname);
  const user =
    req.headers.get("oai-authenticated-user-id") || (preview ? "local" : "");
  const email = (
    req.headers.get("oai-authenticated-user-email") ||
    (preview ? "owner@example.test" : "")
  ).toLowerCase();
  if (!user || !email)
    return { status: "guest", admin: false, email: "", user: "" };
  const admin = email === env.ADMIN_EMAIL?.toLowerCase();
  const invited = env.INVITED_EMAIL?.toLowerCase();
  if (invited && (admin || email === invited))
    await env.DB.prepare(
      "INSERT OR IGNORE INTO members VALUES (?,'approved',?)",
    )
      .bind(invited, Date.now())
      .run();
  const status = admin
    ? "approved"
    : (await env.DB.prepare("SELECT status FROM members WHERE email=?")
        .bind(email)
        .first<string>("status")) || "new";
  return { user, email, admin, status };
}
export async function GET(req: Request) {
  const { user, ...me } = await access(req);
  if (me.status !== "approved") return reply(me);
  const members = me.admin
    ? (
        await env.DB.prepare(
          "SELECT * FROM members ORDER BY updated DESC",
        ).all()
      ).results
    : [];
  const { results } = await env.DB.prepare(
    "SELECT id,played,players,a,b,author=? AS mine FROM games ORDER BY played,rowid",
  )
    .bind(user)
    .all();
  return reply({
    ...me,
    members,
    games: results.map((g) => ({
      ...g,
      players: JSON.parse(String(g.players)),
    })),
  });
}
export async function POST(req: Request) {
  if (req.headers.get("content-type") !== "application/json")
    return reply({}, 403);
  const { user, email, status, admin } = await access(req);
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
      !["approved", "declined"].includes(g.status)
    )
      return reply({}, 403);
    await env.DB.prepare("UPDATE members SET status=?,updated=? WHERE email=?")
      .bind(g.status, Date.now(), g.email)
      .run();
    return reply({});
  }
  if (typeof g.id !== "string") return reply({}, 400);
  if (g.remove) {
    const result = await env.DB.prepare(
      "DELETE FROM games WHERE id=? AND (author=? OR ?=1)",
    )
      .bind(g.id, user, +admin)
      .run();
    return reply({}, result.meta.changes ? 200 : 404);
  }
  if (!valid(g, Date.now())) return reply({}, 400);
  await env.DB.prepare("INSERT OR IGNORE INTO games VALUES (?,?,?,?,?,?)")
    .bind(
      g.id,
      g.played,
      JSON.stringify(
        g.players.map((s: string) => s.trim().replace(/\s+/g, " ")),
      ),
      g.a,
      g.b,
      user,
    )
    .run();
  return reply({});
}
