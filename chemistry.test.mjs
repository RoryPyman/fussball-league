import assert from "node:assert/strict";
import { test } from "node:test";
import { examples, league, pairKey } from "./lib/league.mjs";
import { columnPage, difference, expectedRange, tone } from "./lib/chemistry.mjs";
import { sortPartnerships } from "./lib/trends.mjs";

const fixture = (players, i, a = 8, b = 4) => ({ id: String(i), players, played: i, a, b });

test("heatmap pages fit the available space and cover all 30 attackers exactly once", () => {
  for (const width of [276, 325, 384, 525, 640, 804, 1100]) {
    const { pages } = columnPage(30, width, 0);
    let next = 0;
    for (let i = 0; i < pages; i++) {
      const { index, start, end } = columnPage(30, width, i);
      assert.equal(index, i);
      assert.equal(start, next);
      assert.ok(end > start && 124 + (end - start) * 63 <= width);
      next = end;
    }
    assert.equal(next, 30);
    assert.equal(columnPage(3, width, 25).end, 3);
  }
});

test("chemistry follows each pair across sides using the pre-game chance in the active roles", () => {
  const { pairs, matches } = league([
    fixture(["A", "B", "C", "D"], 1),
    fixture(["C", "D", "a", " B "], 2, 1, 8),
    fixture(["A", "C"], 3),
    fixture(["B", "A", "C", "D"], 4, 7, 8),
  ]);
  const [ab, cd, ba] = pairs;
  assert.equal(pairs.length, 3);
  assert.equal(ab.id, pairKey([" a", "b"]));
  assert.equal(ab.w, 2);
  assert.equal(ab.n, 2);
  assert.ok(ab.expected > 1);
  assert.equal(ab.expected, 0.5 + (1 - matches[2].winChanceA));
  assert.equal(ab.chemistry, 2 - ab.expected);
  assert.deepEqual(ab.results.map((r) => r.side), [0, 1]);
  assert.equal(ab.results[0].total, 0.5);
  assert.equal(ab.results[1].total, ab.chemistry);
  assert.equal(cd.n, 3);
  assert.equal(ba.n, 1);
  assert.equal(ba.chemistry, -matches[0].winChanceA);
});

test("all expected wins balance, the sample leader is reproducible and order is directional", () => {
  const games = examples(Date.now());
  const { pairs } = league(games);
  const sorted = sortPartnerships(pairs, "chemistry");
  const top = sorted[0];
  assert.deepEqual(top.names, ["Sofia Rossi", "Theo Park"]);
  assert.equal(top.w, 6);
  assert.equal(top.n, 7);
  assert.equal(top.expected.toFixed(1), "3.7");
  assert.equal(difference(top.chemistry), "+2.3");
  assert.ok(Math.abs(pairs.reduce((sum, p) => sum + p.chemistry, 0)) < 1e-10);
  assert.equal(sortPartnerships(pairs, "chemistry", true)[0].chemistry, sorted.at(-1).chemistry);
  for (const [column, get] of [
    ["games", p => p.n], ["expected", p => p.expected], ["perTen", p => p.chemistry / p.n],
  ]) {
    const values = sortPartnerships(pairs, column).map(get);
    assert.deepEqual(values, [...values].sort((a, b) => b - a));
  }
});

test("equal odds ranges, mismatched opponents and long histories", () => {
  assert.deepEqual(expectedRange(Array(10).fill({ chance: 0.5 })), [2, 8]);
  assert.deepEqual(expectedRange([{ chance: 1 }, { chance: 0 }, { chance: 0.5 }]), [1, 2]);
  assert.deepEqual(expectedRange(Array(1000).fill({ chance: 0.5 })), [474, 526]);
  assert.deepEqual(expectedRange([]), [0, 0]);
  assert.equal(tone(-0.04), "level");
  assert.equal(difference(-0.001), "0.0");
  assert.equal(difference(-0.5), "−0.5");
});

test("margin and singles do not affect chemistry, replaying a deletion recalculates the baseline", () => {
  const first = fixture(["A", "B", "C", "D"], 1);
  const second = fixture(["C", "D", "A", "B"], 2);
  const score = games => league(games).pairs.find(p => p.names[0] === "A").chemistry;
  assert.equal(score([first, second]), score([{ ...first, b: 0 }, fixture(["A", "B"], 1), second]));
  assert.equal(score([second]), -0.5);
  assert.notEqual(score([first, second]), 0);
});
