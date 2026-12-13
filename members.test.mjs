import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { changeMemberEmail, changePlayerName, gameAuthor, playerNames } from "./lib/members.mjs";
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
  const db = {
    prepare(query) {
      const statement = sql.prepare(query);
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        all() { return { results: statement.all(...args) }; },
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
