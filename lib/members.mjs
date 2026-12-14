import { key } from "./league.mjs";

async function hash(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export async function gameAuthor(memberId) {
  return "member:" + await hash(memberId);
}

export async function firebaseMembership(db, project, identity, ownerEmail) {
  const { user, email, emailVerified } = identity;
  if (emailVerified && email === ownerEmail) return { memberId: email, loginEmail: null };

  // Keep account IDs outside the email namespace used by existing memberships.
  const memberId = "password:" + await hash(JSON.stringify([project, user]));
  const bound = !emailVerified || await db.prepare("SELECT 1 FROM members WHERE email=?")
    .bind(memberId)
    .first();
  return bound ? { memberId, loginEmail: email } : { memberId: email, loginEmail: null };
}

export async function playerNames(db) {
  const rows = await db.prepare(`SELECT name_key,name FROM roster
    UNION SELECT a.name_key,r.name FROM player_aliases a JOIN roster r USING(email)`).all();
  return new Map(rows.results.map(({ name_key, name }) => [name_key, name]));
}

export async function changeMemberEmail(db, email, value) {
  if (email.startsWith("password:")) {
    return { status: 400, message: "This membership is tied to the password account. Its sign-in email is managed by Firebase." };
  }
  const next = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (next.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) {
    return { status: 400, message: "Enter a valid email address." };
  }
  if (next === email) return null;
  const [before, after] = await Promise.all([gameAuthor(email), gameAuthor(next)]);
  try {
    const [moved] = await db.batch([
      db.prepare("INSERT INTO members (email,status,updated,is_admin) SELECT ?,status,?,is_admin FROM members WHERE email=?")
        .bind(next, Date.now(), email),
      db.prepare("UPDATE roster SET email=? WHERE email=?").bind(next, email),
      db.prepare("UPDATE games SET author=? WHERE author=? AND EXISTS (SELECT 1 FROM members WHERE email=?)")
        .bind(after, before, email),
      db.prepare("DELETE FROM members WHERE email=?").bind(email),
    ]);
    return moved.meta.changes ? null : { status: 404, message: "This member no longer exists." };
  } catch (error) {
    if (/UNIQUE constraint failed: members\.email/.test(String(error))) {
      return { status: 409, message: "That email already has a league account or join request." };
    }
    throw error;
  }
}

export async function changePlayerName(db, email, value, { linking = false, requireApproved = false } = {}) {
  const clean = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  if (!clean || clean.length > 32 || clean.includes("@")) {
    return { status: 400, message: "Use a player name of up to 32 characters, without an email address." };
  }
  const nameKey = key(clean);
  const [roster, aliases, history] = await db.batch([
    db.prepare("SELECT name_key FROM roster WHERE email=?").bind(email),
    db.prepare("SELECT name_key FROM player_aliases WHERE email=?").bind(email),
    db.prepare("SELECT DISTINCT player.value AS name FROM games,json_each(games.players) AS player"),
  ]);
  const currentKey = roster.results[0]?.name_key ?? null;
  const ownedKeys = new Set([currentKey, ...aliases.results.map((alias) => alias.name_key)]);
  const existing = history.results.find((player) => key(player.name) === nameKey);
  if (linking && !existing) return { status: 404, message: "This player no longer has any match history." };
  if (linking && !ownedKeys.has(nameKey) && history.results.some((player) => ownedKeys.has(key(player.name)))) {
    return { status: 409, message: "This member already has a player history. Link the profile to a member without match history." };
  }
  if (!linking && existing && !ownedKeys.has(nameKey)) {
    return {
      status: 409,
      message: requireApproved
        ? "This name already has match history. Ask an admin to link it to your account."
        : "This name already has match history. Use Link existing player to attach it.",
    };
  }
  const name = linking ? existing.name.trim().replace(/\s+/g, " ") : clean;
  const [updated] = await db.batch([
    db.prepare(`INSERT INTO roster (email,name,name_key)
      SELECT email,?,? FROM members WHERE email=? AND status<>'declined'
      AND (?=0 OR status='approved')
      AND (SELECT name_key FROM roster WHERE email=?) IS ?
      AND NOT EXISTS (SELECT 1 FROM roster WHERE name_key=? AND email<>?)
      AND NOT EXISTS (SELECT 1 FROM player_aliases WHERE name_key=? AND email<>?)
      AND (?=0 OR ? IS ? OR NOT EXISTS (
        SELECT 1 FROM games,json_each(games.players) AS player
        WHERE player.value=(SELECT name FROM roster WHERE email=?)
      ))
      ON CONFLICT(email) DO UPDATE SET name=excluded.name,name_key=excluded.name_key`)
      .bind(name, nameKey, email, +requireApproved, email, currentKey, nameKey, email, nameKey, email,
        +linking, currentKey, nameKey, email),
    db.prepare(`INSERT INTO player_aliases (name_key,email)
      SELECT ?,email FROM roster WHERE email=? AND name_key=? AND ? IS NOT NULL AND ?<>name_key
      ON CONFLICT(name_key) DO NOTHING`)
      .bind(currentKey, email, nameKey, currentKey, currentKey),
  ]);
  return updated.meta.changes ? null : { status: 409, message: "That name is assigned to another account, or this member has changed. Refresh and try again." };
}
