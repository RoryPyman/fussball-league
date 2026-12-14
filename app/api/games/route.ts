import { env } from "cloudflare:workers";
import { valid, key, MAX_GAME_NOTE_LENGTH } from "../../../lib/league.mjs";
import { firebaseIdentity } from "../../../lib/identity.mjs";
import { changeMemberEmail, changePlayerName, firebaseMembership, gameAuthor, playerNames } from "../../../lib/members.mjs";
export const dynamic = "force-dynamic";
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const ownerEmail = () => env.ADMIN_EMAIL?.trim().toLowerCase();
const gameNote = (value: unknown) =>
  typeof value === "string" && value.trim().length <= MAX_GAME_NOTE_LENGTH
    ? value.trim()
    : null;
const invalidNote = () => reply({ error: `Use up to ${MAX_GAME_NOTE_LENGTH} characters for a game note.` }, 400);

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
  let memberId = email;
  let loginEmail: string | null = null;
  if (!user || !email) {
    const token = req.headers.get("X-League-Auth");
    const identity =
      token && config
        ? await firebaseIdentity(token, config.projectId).catch(() => null)
        : null;
    if (!identity || !config)
      return { status: "guest", admin: false, email: "", user: "", memberId: "", loginEmail: null, config };
    ({ user, email } = identity);
    ({ memberId, loginEmail } = await firebaseMembership(env.DB, config.projectId, identity, ownerEmail()));
    external = true;
  }
  const owner = memberId === ownerEmail();
  if (owner)
    await env.DB.prepare(
      "INSERT OR IGNORE INTO members (email,status,updated) VALUES (?,'approved',?)",
    )
      .bind(memberId, Date.now())
      .run();
  const member = owner ? null : await env.DB.prepare("SELECT status,is_admin FROM members WHERE email=?")
        .bind(memberId)
        .first<{ status: string; is_admin: number }>();
  const status = owner ? "approved" : member?.status ?? "new";
  const admin = owner || (status === "approved" && member?.is_admin === 1);
  // Use the same author across providers. Keep the native ID for pre-existing games.
  const author = await gameAuthor(memberId);
  return { user, author, email, memberId, loginEmail, admin, status, external };
}
export async function GET(req: Request) {
  const { user, author, memberId, loginEmail, ...me } = await access(req);
  if (me.status !== "approved") return reply(me);
  const members = me.admin
    ? (
        await env.DB.prepare(
          "SELECT m.email AS id,m.login_email,m.status,m.updated,m.is_admin,r.name FROM members m LEFT JOIN roster r ON m.email=r.email ORDER BY m.updated DESC",
        ).all<{ id: string; login_email: string | null; status: string; updated: number; is_admin: number; name: string | null }>()
      ).results.map(({ is_admin, login_email, ...member }) => ({
        ...member,
        email: login_email ?? member.id,
        accountBound: login_email !== null,
        role: member.id === ownerEmail() ? "Owner" : is_admin === 1 ? "Admin" : "Member",
      }))
    : [];
  const roster = (
    await env.DB.prepare(
      "SELECT roster.name,roster.email FROM roster JOIN members USING (email) WHERE status='approved' ORDER BY name_key",
    ).all<{ name: string; email: string }>()
  ).results;
  const { results } = await env.DB.prepare(
    "SELECT id,played,players,a,b,note,author IN (?,?) AS mine FROM games ORDER BY played,rowid",
  )
    .bind(user, author)
    .all();
  const displayNames = await playerNames(env.DB);
  return reply({
    ...me,
    ...(me.admin ? { memberId } : {}),
    members,
    roster: roster.map((player) => player.name),
    displayName: roster.find((player) => player.email === memberId)?.name ?? "",
    games: results.map((g) => ({
      ...g,
      players: (JSON.parse(String(g.players)) as string[]).map(
        (name) => displayNames.get(key(name)) ?? name,
      ),
    })),
  });
}
export async function POST(req: Request) {
  if (req.headers.get("content-type") !== "application/json")
    return reply({}, 403);
  const { user, author, memberId, loginEmail, status, admin } = await access(req);
  if (!user) return reply({}, 403);
  const g = await req.json<any>().catch(() => null);
  if (!g) return reply({}, 400);
  if (g.action === "join" && status === "new") {
    await env.DB.prepare("INSERT OR IGNORE INTO members (email,status,updated,login_email) VALUES (?,'pending',?,?)")
      .bind(memberId, Date.now(), loginEmail)
      .run();
    return reply({});
  }
  if (status !== "approved") return reply({}, 403);
  if (g.action === "profile-name") {
    const error = await changePlayerName(env.DB, memberId, g.name, { requireApproved: true });
    return error ? reply({ error: error.message }, error.status) : reply({});
  }
  if (["membership", "role", "name", "link", "email"].includes(g.action)) {
    const target = g.memberId ?? g.email;
    if (!admin || typeof target !== "string") return reply({}, 403);
    return changeMembership(g, memberId, target);
  }
  if (typeof g.id !== "string") return reply({}, 400);
  if (g.action === "game-note") {
    const note = gameNote(g.note);
    const previous = gameNote(g.previous);
    if (note === null || previous === null) return invalidNote();
    const result = await env.DB.prepare(`UPDATE games SET note=?
      WHERE id=? AND (note=? OR note=?) AND (author IN (?,?) OR ?=1)
      AND EXISTS (SELECT 1 FROM members WHERE email=? AND status='approved')`)
      .bind(note, g.id, previous, note, user, author, +admin, memberId)
      .run();
    return result.meta.changes
      ? reply({})
      : reply({ error: "The note changed or you don’t have permission to edit it. Refresh and try again." }, 409);
  }
  if (g.remove) {
    const result = await env.DB.prepare(
      "DELETE FROM games WHERE id=? AND (author IN (?,?) OR ?=1)",
    )
      .bind(g.id, user, author, +admin)
      .run();
    return reply({}, result.meta.changes ? 200 : 404);
  }
  if (!valid(g, Date.now())) return reply({}, 400);
  const note = gameNote(g.note === undefined ? "" : g.note);
  if (note === null) return invalidNote();
  // Check the entire lineup and membership at the instant of insertion.
  const result = await env.DB.prepare(
    `INSERT OR IGNORE INTO games (id,played,players,a,b,author,note)
    SELECT ?,?,?,?,?,?,?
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
      note,
      memberId,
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

async function changeMembership(g: any, actor: string, targetId: string) {
  const target = targetId.trim().toLowerCase();
  if (!target) return reply({}, 400);
  if (g.action === "name" || g.action === "link") {
    const error = await changePlayerName(env.DB, target, g.name, { linking: g.action === "link" });
    return error ? reply({ error: error.message }, error.status) : reply({});
  }
  const owner = ownerEmail();
  if (target === owner || target === actor) return reply({}, 403);
  if (g.action === "email") {
    if (typeof g.nextEmail === "string" && g.nextEmail.trim().toLowerCase() === owner)
      return reply({ error: "The owner’s sign-in address is reserved." }, 409);
    const error = await changeMemberEmail(env.DB, target, g.nextEmail);
    return error ? reply({ error: error.message }, error.status) : reply({});
  }
  if (g.action === "role") {
    if (typeof g.admin !== "boolean") return reply({}, 400);
    const result = await env.DB.prepare("UPDATE members SET is_admin=?,updated=? WHERE email=? AND status='approved'")
      .bind(+g.admin, Date.now(), target)
      .run();
    return result.meta.changes ? reply({}) : reply({ error: "Approve this member before changing their role." }, 409);
  }
  if (!["approved", "declined"].includes(g.status)) return reply({}, 400);
  const result = await env.DB.prepare("UPDATE members SET status=?,updated=?,is_admin=CASE WHEN ?='declined' THEN 0 ELSE is_admin END WHERE email=?")
    .bind(g.status, Date.now(), g.status, target)
    .run();
  return result.meta.changes ? reply({}) : reply({ error: "This member no longer exists." }, 404);
}
