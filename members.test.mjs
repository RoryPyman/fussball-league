import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { changeMemberEmail, changePlayerName, firebaseMembership, gameAuthor, playerNames } from "./lib/members.mjs";
import { key, league } from "./lib/league.mjs";

async function setup(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  const migration = (file) => sql.exec(readFileSync(new URL(`./drizzle/${file}`, import.meta.url), "utf8"));
  migration("0000_games.sql");
  migration("0001_members.sql");
  migration("0002_roster.sql");
  sql.exec(`INSERT INTO members VALUES ('current@example.test','approved',1),('new@example.test','pending',1);
    INSERT INTO roster VALUES ('current@example.test','Original Name','original name');`);
  sql.prepare("INSERT INTO games VALUES (?,1,?,8,3,?)")
    .run("game", '["ORIGINAL  NAME","From Excel"]', await gameAuthor("current@example.test"));
  migration("0003_member_admin.sql");
  migration("0004_player_aliases.sql");
  migration("0006_password_member_email.sql");
  const db = {
    prepare(query) {
      const statement = sql.prepare(query);
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        all() { return { results: statement.all(...args) }; },
        first() { return statement.get(...args) ?? null; },
        run() { return { meta: statement.run(...args) }; },
        execute() { return /^\s*SELECT\b/.test(query) ? this.all() : this.run(); },
      };
    },
    batch(statements) {
      sql.exec("BEGIN");
      try {
        const output = statements.map((statement) => statement.execute());
        sql.exec("COMMIT");
        return output;
      } catch (error) {
        sql.exec("ROLLBACK");
        throw error;
      }
    },
  };
  return { sql, db };
}

test("renaming a player preserves historical appearances across spelling variants", async (t) => {
  const { db, sql } = await setup(t);
  assert.equal(await changePlayerName(db, "current@example.test", "Updated Name", { requireApproved: true }), null);
  const stored = sql.prepare("SELECT * FROM games").get();
  const names = await playerNames(db);
  const players = JSON.parse(stored.players).map((name) => names.get(key(name)) ?? name);
  assert.equal(league([{ ...stored, players }]).people[0].name, "Updated Name");
  assert.equal(league([{ ...stored, players }]).people[0].w, 1);
  assert.equal(names.get("original name"), "Updated Name");
  assert.equal((await changePlayerName(db, "new@example.test", "Original Name", { linking: true })).status, 409);
});

test("password membership is isolated from the verified email and other accounts", async (t) => {
  const { db, sql } = await setup(t);
  const owner = "owner@example.test";
  const password = { user: "firebase:password-user", email: "current@example.test", emailVerified: false };
  const member = await firebaseMembership(db, "league", password, owner);
  assert.equal(member.loginEmail, password.email);
  assert.notEqual(member.memberId, password.email);
  assert.equal(sql.prepare("SELECT status FROM members WHERE email=?").get(member.memberId), undefined);
  sql.prepare("INSERT INTO members (email,status,updated,login_email) VALUES (?,'approved',2,?)")
    .run(member.memberId, member.loginEmail);
  assert.equal(sql.prepare("SELECT status FROM members WHERE email=?").get(member.memberId).status, "approved");
  assert.notEqual((await firebaseMembership(db, "league", { ...password, user: "firebase:other" }, owner)).memberId, member.memberId);
  assert.notEqual((await firebaseMembership(db, "other-league", password, owner)).memberId, member.memberId);
  assert.deepEqual(await firebaseMembership(db, "league", { ...password, emailVerified: true }, owner), member);
  assert.equal((await firebaseMembership(db, "league", { ...password, user: "firebase:other", emailVerified: true }, owner)).memberId, password.email);
  assert.notEqual((await firebaseMembership(db, "league", { ...password, email: owner }, owner)).memberId, owner);
  assert.equal((await firebaseMembership(db, "league", { ...password, email: owner, emailVerified: true }, owner)).memberId, owner);
  assert.notEqual(await gameAuthor(member.memberId), await gameAuthor(password.email));
  assert.equal((await changeMemberEmail(db, member.memberId, "different@example.test")).status, 400);
});

test("a pending account can claim exactly one unlinked historical profile", async (t) => {
  const { db, sql } = await setup(t);
  assert.equal((await changePlayerName(db, "new@example.test", "Free Name", { requireApproved: true })).status, 409);
  assert.equal((await changePlayerName(db, "new@example.test", "From Excel", { requireApproved: true })).status, 409);
  assert.equal(await changePlayerName(db, "new@example.test", "from excel", { linking: true }), null);
  assert.equal(sql.prepare("SELECT status FROM members WHERE email='new@example.test'").get().status, "pending");
  assert.equal((await playerNames(db)).get("from excel"), "From Excel");
  assert.equal((await changePlayerName(db, "current@example.test", "From Excel", { linking: true })).status, 409);
});

test("changing an email transfers role, player aliases and game ownership atomically", async (t) => {
  const { db, sql } = await setup(t);
  sql.exec("UPDATE members SET is_admin=1 WHERE email='current@example.test'");
  await changePlayerName(db, "current@example.test", "Updated Name");
  assert.equal((await changeMemberEmail(db, "current@example.test", "new@example.test")).status, 409);
  assert.equal(sql.prepare("SELECT email FROM roster").get().email, "current@example.test");
  assert.equal(await changeMemberEmail(db, "current@example.test", " Moved@Example.Test "), null);
  assert.equal(sql.prepare("SELECT * FROM members WHERE email='current@example.test'").get(), undefined);
  const account = sql.prepare("SELECT * FROM members WHERE email='moved@example.test'").get();
  assert.equal(account.is_admin, 1);
  assert.equal(account.status, "approved");
  assert.equal(sql.prepare("SELECT email FROM player_aliases").get().email, "moved@example.test");
  assert.equal(sql.prepare("SELECT author FROM games").get().author, await gameAuthor("moved@example.test"));
});
