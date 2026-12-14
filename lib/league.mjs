export const roles = ["Singles", "Defence", "Attack"];
export const WIN_SCORE = 8;
export const MAX_GAME_NOTE_LENGTH = 500;
export const STARTING_ELO = 1000;
const eloNumber = new Intl.NumberFormat("en-GB", {
  useGrouping: false,
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
export const formatElo = (value) => eloNumber.format(value);
const wholeNumber = new Intl.NumberFormat("en-GB", { useGrouping: false, maximumFractionDigits: 0 });
export const wholeElo = (value) => wholeNumber.format(value);
export function dailyElo(value) {
  const amount = wholeElo(Math.abs(value));
  return amount === "0" ? "±0" : (value > 0 ? "+" : "−") + amount;
}

// Use the same unrounded mean as Overall. A starting Elo isn't evidence of role balance.
export function roleSpread(defence, attack) {
  if (!defence.n || !attack.n) return null;
  const mean = averageElo(defence.elo, attack.elo);
  if (!mean) return null;
  return {
    percent: Math.abs(attack.elo - defence.elo) * 100 / Math.abs(mean),
    stronger: attack.elo === defence.elo ? null : attack.elo > defence.elo ? "Attack" : "Defence",
  };
}
const winPercent = new Intl.NumberFormat("en-GB", { style: "percent", maximumFractionDigits: 1 });
export const formatWinChance = (chance) => winPercent.format(chance);
const roundElo = (value) => Math.round(value * 10) / 10;
// Keep exact half-tenths when averaging two ratings, before display rounding.
const averageElo = (a, b) => Math.round((a + b) * 10) / 20;
export const teamElo = (first, second) => second === undefined ? first : averageElo(first, second);
export const eloWinChance = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));
export function validScore(a, b) {
  return (
    [a, b].every((n) => Number.isInteger(n) && n >= 0) &&
    Math.max(a, b) === WIN_SCORE &&
    a !== b
  );
}
export const key = (name) => name.trim().replace(/\s+/g, " ").toLowerCase();
export const pairKey = (names) => JSON.stringify(names.map(key));
export function valid({ id, played, players, a, b }, now) {
  return (
    typeof id === "string" &&
    /^[a-f0-9-]{36}$/.test(id) &&
    Number.isSafeInteger(played) &&
    played > 0 &&
    played <= now + 60000 &&
    Array.isArray(players) &&
    [2, 4].includes(players.length) &&
    players.every((n) => typeof n === "string" && n.trim() && n.length <= 32) &&
    new Set(players.map(key)).size === players.length &&
    validScore(a, b)
  );
}
function record(name) {
  return {
    name,
    elo: STARTING_ELO,
    peak: STARTING_ELO,
    w: 0,
    n: 0,
    gf: 0,
    ga: 0,
    run: 0,
    best: 0,
    clean: 0,
    form: [],
    history: [STARTING_ELO],
    times: [],
    today: null,
    whitewashWins: 0,
    whitewashLosses: 0,
    leading: 0,
  };
}
function update(p, x, y, d, played) {
  p.n++;
  p.gf += x;
  p.ga += y;
  if (x === 8 && y === 0) p.whitewashWins++;
  if (y === 8 && x === 0) p.whitewashLosses++;
  p.clean += +(y === 0);
  p.w += +(x > y);
  p.run = x > y ? p.run + 1 : 0;
  p.best = Math.max(p.best, p.run);
  p.times.push(played);
  p.form.push(x > y ? "W" : "L");
  p.elo = roundElo(p.elo + d);

  p.history.push(p.elo);
  p.peak = Math.max(p.peak, p.elo);
}

const londonDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
});
export const rankOrder = (a, b) => b.elo - a.elo || b.w - a.w;

// Between results a table is unchanged. Credit elapsed time to each joint leader.
function creditLeaders(people, index, elapsed) {
  if (elapsed <= 0) return;
  let leaders = [];
  for (const p of people.values()) {
    const entry = index === 3 ? p.doubles : p.ratings[index];
    if (!entry.n) continue;
    const order = leaders.length ? rankOrder(entry, leaders[0]) : -1;
    if (order < 0) leaders = [entry];
    else if (order === 0) leaders.push(entry);
  }
  for (const leader of leaders) leader.leading += elapsed;
}
export function league(games, now = Date.now()) {
  const day = londonDate.format(now);
  const last = [null, null, null, null];
  function accrue(i, time) {
    if (last[i] !== null) creditLeaders(people, i, time - last[i]);
    last[i] = time;
  }

  const people = new Map(),
    pairs = new Map(),
    matches = [];
  let goals = 0;
  for (const g of games) {
    const size = g.players.length / 2;
    const isToday = londonDate.format(g.played) === day;
    for (const i of size === 1 ? [0] : [1, 2, 3])
      accrue(i, Math.min(now, g.played));
    const team = g.players.map((name, i) => {
      const k = key(name);
      if (!people.has(k))
        people.set(k, {
          ...record(name),
          doubles: { name, n: 0, w: 0, elo: STARTING_ELO, leading: 0, form: [], today: null },
          ratings: roles.map(() => record(name)),
        });
      const person = people.get(k);
      return { person, r: person.ratings[size === 1 ? 0 : 1 + (i % 2)] };
    });
    const rating = (i) => teamElo(team[i].r.elo, size === 2 ? team[i + 1].r.elo : undefined);
    const preMatchElo = [rating(0), rating(size)];
    const winChanceA = eloWinChance(...preMatchElo);
    const upset = g.a > g.b ? winChanceA : 1 - winChanceA;
    const delta = Math.max(1, roundElo(32 * (1 - upset)));
    for (let i = 0; i < 2; i++) {
      const side = team.slice(i * size, (i + 1) * size),
        x = i ? g.b : g.a,
        y = i ? g.a : g.b;
      for (const { person, r } of side) {
        update(person, x, y, 0, g.played);
        const change = x > y ? delta : -delta;
        update(r, x, y, change, g.played);
        if (isToday) r.today = roundElo((r.today ?? 0) + change);
        if (size === 2) {
          const d = person.doubles;
          const [, defence, attack] = person.ratings;
          d.elo = averageElo(defence.elo, attack.elo);
          d.n++;
          if (x > y) d.w++;
          d.form.push(x > y ? "W" : "L");
          if (isToday) d.today = averageElo(defence.today ?? 0, attack.today ?? 0);
        }
      }
      if (size === 2) {
        const names = side.map((t) => t.person.name);
        const k = pairKey(names);
        if (!pairs.has(k))
          pairs.set(k, {
            ...record(names.join(" & ")),
            names,
            id: k,
            expected: 0,
            chemistry: 0,
            results: [],
          });
        const pair = pairs.get(k);
        const chance = i === 0 ? winChanceA : 1 - winChanceA;
        update(pair, x, y, 0, g.played);
        pair.expected += chance;
        pair.chemistry = pair.w - pair.expected;
        pair.results.push({ gameId: g.id, side: i, chance, total: pair.chemistry });
      }
    }
    goals += g.a + g.b;
    matches.push({ ...g, delta, upset, preMatchElo, winChanceA });
  }
  for (const i of last.keys()) accrue(i, now);
  for (const p of people.values()) p.doubles.spread = roleSpread(p.ratings[1], p.ratings[2]);
  return {
    people: [...people.values()],
    pairs: [...pairs.values()],
    matches: matches.reverse(),
    goals,
  };
}
export function examples(now) {
  const names = [
    "Alex Morgan",
    "Jamie Chen",
    "Sam Patel",
    "Maya Ellis",
    "Ben Foster",
    "Sofia Rossi",
    "Liam Reid",
    "Ella Brooks",
    "Noah Jones",
    "Theo Park",
  ];
  let seed = 123;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 156 }, (_, i) => {
    const pool = [...names],
      players = Array.from(
        { length: i % 3 === 0 ? 2 : 4 },
        () => pool.splice(Math.floor(random() * pool.length), 1)[0],
      );
    const scores = [WIN_SCORE, Math.floor(random() * WIN_SCORE)];
    if (random() < 0.5) scores.reverse();
    return {
      id: String(i),
      played: now - ((155 - i) * 132 + 18) * 60000,
      players,
      a: scores[0],
      b: scores[1],
    };
  });
}
