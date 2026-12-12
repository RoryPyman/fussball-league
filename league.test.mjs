import assert from "node:assert/strict";
import { test } from "node:test";
import { league, valid, examples } from "./lib/league.mjs";
const match = {
  id: "a".repeat(36),
  players: ["A", "B", "C", "D"],
  a: 10,
  b: 0,
  played: 1,
};
test("only active doubles positions change", () => {
  const { people, pairs } = league([match]);
  assert.deepEqual(
    people.map((p) => p.ratings.map((r) => r.elo)),
    [
      [1000, 1016, 1000],
      [1000, 1000, 1016],
      [1000, 984, 1000],
      [1000, 1000, 984],
    ],
  );
  assert.equal(pairs[0].clean, 1);
});
test("upset pays more and replay is deterministic", () => {
  const win = { ...match, players: ["A", "C"] };
  const lose = { ...win, a: 0, b: 10 };
  const { people, matches } = league([match, win, lose]);
  assert.equal(matches[0].delta, 17);
  assert.equal(people[0].ratings[0].elo, 999);
  assert.equal(people[0].best, 2);
  assert.equal(people[0].run, 0);
  assert.equal(league([match, lose]).people[0].ratings[0].elo, 984);
});
test("validation", () => {
  assert.ok(valid(match, 1));
  for (const change of [
    { players: ["a", " A "] },
    { players: ["a", "b", "c"] },
    { a: 0 },
    { b: -1 },
    { a: 3.5 },
    { played: 999999 },
  ])
    assert.ok(!valid({ ...match, ...change }, 1));
});
test("each role conserves total Elo", () => {
  const { people } = league(examples(Date.now()));
  for (let i = 0; i < 3; i++)
    assert.equal(
      people.reduce((s, p) => s + p.ratings[i].elo, 0),
      people.length * 1000,
    );
});
