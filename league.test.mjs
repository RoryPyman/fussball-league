import assert from "node:assert/strict";
import { test } from "node:test";
import { league, valid, examples, formatElo, wholeElo, dailyElo, roleSpread, rankOrder } from "./lib/league.mjs";
const match = {
  id: "a".repeat(36),
  players: ["A", "B", "C", "D"],
  a: 8,
  b: 0,
  played: 1,
};
test("spread uses the unrounded mean, identifies the higher role and requires both roles", () => {
  const high = { n: 2, elo: 1050.2 };
  const low = { n: 1, elo: 949.8 };
  assert.ok(Math.abs(roleSpread(high, low).percent - 10.04) < 1e-10);
  assert.equal(roleSpread(high, low).stronger, "Defence");
  assert.equal(roleSpread(low, high).stronger, "Attack");
  assert.equal(roleSpread(low, high).percent, roleSpread(high, low).percent);
  assert.deepEqual(roleSpread(high, high), { percent: 0, stronger: null });
  assert.equal(roleSpread(high, { n: 0, elo: 1000 }), null);
  const { people } = league([match, { ...match, players: ["B", "A", "D", "C"], a: 2, b: 8 }]);
  assert.equal(people[0].doubles.spread.percent, 3.2);
  assert.equal(people[0].doubles.spread.stronger, "Defence");
  assert.equal(league([match]).people[0].doubles.spread, null);
});

test("whole Elo is presentation only and small daily changes never show signed zero", () => {
  assert.equal(wholeElo(1000.45), "1000");
  assert.equal(wholeElo(1000.5), "1001");
  assert.equal(wholeElo(999.9), "1000");
  assert.equal(dailyElo(2.5), "+3");
  assert.equal(dailyElo(-2.5), "−3");
  assert.equal(dailyElo(-0.45), "±0");
  assert.equal(dailyElo(0.1), "±0");
  assert.equal(formatElo(998.5), "998.5");
  assert.ok(rankOrder({ elo: 1000.4, w: 1 }, { elo: 1000.1, w: 10 }) < 0);
});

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
test("overall doubles averages Elo and tracks form in replay order", () => {
  const games = [
    { ...match, players: ["B", "A", "C", "D"] },
    {
      ...match,
      players: ["A", "B", "D", "C"],
      a: 0,
      b: 8,
    },
  ];
  const { people } = league(games, match.played);
  const a = people.find((p) => p.name === "A");
  assert.deepEqual(a.ratings.slice(1).map((r) => r.elo), [984, 1016]);
  assert.equal(a.doubles.elo, 1000);
  assert.equal(a.doubles.n, 2);
  assert.equal(a.doubles.w, 1);
  assert.deepEqual(a.doubles.form, ["W", "L"]);
  assert.equal(a.doubles.today, 0);

  const first = league(games.slice(0, 1), match.played).people.find((p) => p.name === "A");
  assert.equal(first.doubles.elo, 1008);
  assert.equal(first.doubles.today, 8);
  const past = league(games, 86_400_000).people.find((p) => p.name === "A");
  assert.equal(past.doubles.today, null);
});
test("upset pays more and replay is deterministic", () => {
  const win = { ...match, players: ["A", "C"] };
  const lose = { ...win, a: 0, b: 8 };
  const { people, matches } = league([match, win, lose]);
  assert.equal(matches[0].delta, 17.5);
  assert.equal(people[0].ratings[0].elo, 998.5);
  assert.equal(formatElo(people[0].ratings[0].elo), "998.5");
  assert.equal(formatElo(1000), "1000.0");
  assert.equal(formatElo(1017.45), "1017.5");
  assert.equal(people[0].best, 2);
  assert.equal(people[0].run, 0);
  assert.equal(league([match, lose]).people[0].ratings[0].elo, 984);
});
test("match probabilities use the active lineups’ ratings before the result", () => {
  const singles = { ...match, players: ["A", "C"] };
  const rematch = { ...match, a: 6, b: 8 };
  const { matches: [second, first] } = league([singles, match, rematch]);

  assert.deepEqual(first.preMatchElo, [1000, 1000]);
  assert.equal(first.winChanceA, 0.5);
  assert.deepEqual(second.preMatchElo, [1016, 984]);
  assert.ok(second.winChanceA > 0.5);
  assert.equal(second.upset, 1 - second.winChanceA);
  assert.equal(second.delta, 17.5);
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
      people.reduce((s, p) => s + Math.round(p.ratings[i].elo * 10), 0),
      people.length * 10000,
    );
});
import { trend, activity } from "./lib/trends.mjs";
test("chart dates and cumulative win rates stay position-specific", () => {
  const { people } = league([
    match,
    { ...match, played: 4, players: ["A", "B"] },
    { ...match, played: 7, a: 1, b: 8 },
    { ...match, played: 9, players: ["B", "A", "C", "D"] },
  ]);
  const a = people[0];
  assert.deepEqual(trend(a.ratings[1], true), [
    { time: 1, value: 100 },
    { time: 7, value: 50 },
  ]);
  assert.deepEqual(trend(a.ratings[1], false), [
    { time: 1, value: 1016 },
    { time: 7, value: 998.5 },
  ]);
  assert.deepEqual(trend(a.ratings[2], true), [{ time: 9, value: 100 }]);
  assert.deepEqual(activity(people, "Doubles")[0], {
    name: "A",
    w: 2,
    n: 3,
    rate: 2 / 3,
  });
  assert.equal(activity(people, "Singles").length, 2);
});
test("player counts sum to the number of seats played", () => {
  const data = examples(Date.now()),
    { people } = league(data);
  const total = (scope) =>
    activity(people, scope).reduce((sum, row) => sum + row.n, 0);
  assert.equal(
    total("All"),
    data.reduce((sum, g) => sum + g.players.length, 0),
  );
  assert.equal(total("All"), total("Doubles") + total("Singles"));
});
import { partnerships, sortPartnerships, weeklyRecap } from "./lib/trends.mjs";
test("singles and doubles end when either side reaches eight", () => {
  for (const players of [["A", "B"], match.players]) {
    for (let a = 0; a <= 10; a++) {
      for (let b = 0; b <= 10; b++) {
        assert.equal(
          valid({ ...match, players, a, b }, 1),
          (a === 8 && b < 8) || (b === 8 && a < 8),
          `${players.length} players, ${a}–${b}`,
        );
      }
    }
  }
});
test("every sample game finishes at eight", () => {
  const now = Date.now();
  for (const game of examples(now)) {
    assert.ok(valid({ ...game, id: match.id }, now));
    assert.equal(Math.max(game.a, game.b), 8);
  }
});
test("partnership search is directional, partial and case insensitive", () => {
  const pairs = [
    ["Pat", "Sam"],
    ["Pat", "Sammy"],
    ["Sam", "Pat"],
    ["Jo", "Sam"],
  ].map((names) => ({ names }));
  assert.deepEqual(partnerships(pairs, "", " sam "), [pairs[0], pairs[3]]);
  assert.deepEqual(partnerships(pairs, "pA", ""), pairs.slice(0, 2));
  assert.deepEqual(partnerships(pairs, "pat", "sAM"), [pairs[0]]);
  assert.deepEqual(partnerships(pairs, "Sam", "Jo"), []);
});

test("partnership sorting supports every column over the full filtered results", () => {
  const pairs = [
    { names: ["Pat", "Sam"], w: 3, n: 5 },
    { names: ["Chris", "Taylor"], w: 1, n: 1 },
    { names: ["Jo", "Drew"], w: 4, n: 8 },
  ];
  const [pat, chris, jo] = pairs;
  assert.deepEqual(sortPartnerships(pairs), [jo, pat, chris]);
  assert.deepEqual(sortPartnerships(pairs, "wins", true), [chris, pat, jo]);
  assert.deepEqual(sortPartnerships(pairs, "defence", true), [chris, jo, pat]);
  assert.deepEqual(sortPartnerships(pairs, "defence"), [pat, jo, chris]);
  assert.deepEqual(sortPartnerships(pairs, "attack", true), [jo, pat, chris]);
  assert.deepEqual(sortPartnerships(pairs, "attack"), [chris, pat, jo]);
  assert.deepEqual(sortPartnerships(pairs, "rate"), [chris, pat, jo]);
  assert.deepEqual(sortPartnerships(pairs, "rate", true), [jo, pat, chris]);
  assert.deepEqual(sortPartnerships(partnerships(pairs, "pAt", ""), "rate"), [pat]);
  assert.deepEqual(pairs, [pat, chris, jo]);
});

test("weekly recap counts recent games and uses replay Elo by role", () => {
  const week = 7 * 24 * 60 * 60 * 1000;
  const now = week + 1;
  const prior = { ...match, played: now - week };
  const upset = { ...match, played: now - 2, a: 0, b: 8 };
  const repeat = { ...upset, played: now - 1, a: 1 };
  const singles = { ...match, played: now, players: ["A", "C"], b: 3 };
  const future = { ...match, played: now + 1 };
  const { matches } = league([prior, upset, repeat, singles, future], now);
  const recap = weeklyRecap(matches, now);
  assert.equal(recap.games, 3);
  assert.equal(recap.goals, 28);
  assert.equal(recap.upset.played, upset.played);
  assert.equal(recap.upset.upset < 0.5, true);
  assert.deepEqual(recap.partnership, { names: ["C", "D"], w: 2 });
  const gain = matches.filter((g) => [upset.played, repeat.played].includes(g.played));
  assert.deepEqual(recap.gain, {
    name: "C",
    role: "Defence",
    elo: Number((gain[0].delta + gain[1].delta).toFixed(1)),
  });
  assert.deepEqual(weeklyRecap([matches.at(-1)], now), {
    games: 0, goals: 0, upset: null, gain: null, partnership: null,
  });
});
import { playerReport } from "./lib/player.mjs";
import { balanceMatchup, predictMatchup } from "./lib/matchup.mjs";

test("player form uses the last ten appearances and each side's pre-match odds", () => {
  const appearances = Array.from({ length: 13 }, (_, index) => ({
    ...match,
    played: 20 - index,
    players: index % 2 ? ["C", "D", "A", "B"] : ["A", "B"],
    a: index === 1 || index === 3 ? 6 : 8,
    b: index === 1 || index === 3 ? 8 : 6,
    winChanceA: 0.75,
  }));
  const { form } = playerReport("a", [{ ...match, players: ["C", "D"] }, ...appearances]);
  assert.deepEqual(form, { games: 10, actual: 7, expected: 5 });
  assert.deepEqual(playerReport("A", appearances.slice(0, 1)).form, { games: 1, actual: 1, expected: 0.75 });
});

test("Matchup Lab predictions match the next game in the Elo replay", () => {
  const previous = [match, { ...match, played: 2, players: ["B", "A", "C", "D"] }];
  const ratings = new Map(league(previous).people.map((player) => [player.name.toLowerCase(), player.ratings]));
  const lineup = ["C", "B", "D", "A"];
  const forecast = predictMatchup(lineup, ratings);
  const actual = league([...previous, { ...match, played: 3, players: lineup }]).matches[0];
  assert.deepEqual(forecast.teams, actual.preMatchElo);
  assert.equal(forecast.winChanceA, actual.winChanceA);
  assert.deepEqual(predictMatchup(["Unrated 1", "Unrated 2"], ratings), { teams: [1000, 1000], winChanceA: 0.5 });
  assert.equal(predictMatchup(["A", " a "], ratings), null);
});

test("balancing doubles considers positions as well as partners", () => {
  const ratings = new Map([
    ["a", [1000, 1300, 900]],
    ["b", [1000, 1300, 900]],
    ["c", [1000, 1100, 1500]],
    ["d", [1000, 1100, 1500]],
  ].map(([name, values]) => [name, values.map((elo) => ({ elo }))]));
  const lineup = ["A", "B", "C", "D"];
  assert.deepEqual(predictMatchup(lineup, ratings).teams, [1100, 1300]);
  const best = balanceMatchup(lineup, ratings);
  assert.deepEqual([...best].sort(), lineup);
  assert.equal(predictMatchup(best, ratings).winChanceA, 0.5);
  assert.equal(balanceMatchup(best, ratings), best);
});

test("profile treats the selected player as the home side across roles", () => {
  const { matches } = league([
    match,
    { ...match, played: 2, a: 7, b: 8 },
    { ...match, played: 3, players: ["B", "A"], a: 8, b: 7 },
  ]);
  const a = playerReport("a", matches);
  assert.deepEqual(a.teammate, { name: "B", w: 1, l: 1 });
  assert.equal(a.firstWon, false);
  assert.equal(a.streak, 2);
  assert.equal(a.closeLosses, 2);
  const d = playerReport("D", matches);
  assert.equal(d.recent[0].role, "Attack");
  assert.equal(d.recent[0].partner, "C");
  assert.equal(d.recent[0].x, 8);
  assert.deepEqual(d.recent[0].rivals, ["A", "B"]);
  assert.equal(d.closeWins, 1);
  assert.equal(d.rival.l, 1);
});
test("today uses London midnight, sums all results, and ignores idle roles", () => {
  const now = Date.parse("2026-07-12T14:00:00Z");
  const before = Date.parse("2026-07-11T22:59:00Z"),
    after = before + 60000;
  const games = [
    { ...match, played: before },
    { ...match, played: after },
    { ...match, played: now - 1, a: 0, b: 8 },
  ];
  const { people } = league(games, now);
  const a = people[0];
  assert.equal(a.ratings[1].today, -4.3);
  assert.equal(a.ratings[2].today, null);
  assert.equal(league(games, now + 86400000).people[0].ratings[1].today, null);
  assert.equal(a.whitewashWins, 2);
  assert.equal(a.whitewashLosses, 1);
  assert.equal(a.ratings[2].whitewashWins, 0);
});
test("leadership time follows each table, includes current run and ties", () => {
  const games = [
    { ...match, played: 1000 },
    { ...match, played: 3000, a: 7, b: 8 },
    { ...match, players: ["B", "D"], played: 4000 },
  ];
  const { people } = league(games, 6000);
  const [a, b, c, d] = people;
  assert.equal(a.ratings[1].leading, 2000);
  assert.equal(c.ratings[1].leading, 3000);
  assert.equal(d.ratings[2].leading, 3000);
  assert.equal(b.ratings[0].leading, 2000);
  assert.equal(a.doubles.leading, 2000);
  assert.equal(b.doubles.leading, 2000);
  assert.equal(c.doubles.leading, 3000);
  assert.equal(d.doubles.leading, 3000);
  assert.equal(c.whitewashLosses, 1);
  assert.equal(c.whitewashWins, 0);
  assert.equal(b.whitewashWins, 2);
  assert.deepEqual(
    trend(b, false, true).map((p) => p.value),
    [1, 2, 3],
  );
  assert.equal(activity(people, "Defence").length, 2);
  assert.equal(activity(people, "Attack")[0].name, "B");
});
