import { key, roles } from "./league.mjs"; // Points are recorded only when this player actually played this position.
export function trend(rating, winRate, games = false) {
  let wins = 0;
  return rating.times.map((time, i) => {
    if (games) return { time, value: i + 1 };
    if (rating.form[i] === "W") wins++;
    return {
      time,
      value: winRate
        ? Math.round((100 * wins) / (i + 1))
        : rating.history[i + 1],
    };
  });
}

export function activity(people, scope) {
  return people
    .map((person) => {
      const ratings =
        scope === "All"
          ? person.ratings
          : scope === "Doubles"
            ? person.ratings.slice(1)
            : [person.ratings[roles.indexOf(scope)]];
      const n = ratings.reduce((sum, r) => sum + r.n, 0);
      const w = ratings.reduce((sum, r) => sum + r.w, 0);
      return { name: person.name, n, w, rate: n ? w / n : 0 };
    })
    .filter((row) => row.n);
}

// A full player name takes precedence over longer names sharing that prefix.
export function partnerships(teams, defence, attack) {
  const matches = [defence, attack].map((text, i) => {
    const q = key(text);
    const exact = teams.some((p) => key(p.names[i]) === q);
    return (name) => (exact ? key(name) === q : key(name).includes(q));
  });
  return teams.filter((p) => matches[0](p.names[0]) && matches[1](p.names[1]));
}

const compareNames = (a, b) => a.localeCompare(b, "en-GB", { sensitivity: "base" });
const comparePartnerships = {
  defence: (a, b) => compareNames(a.names[0], b.names[0]),
  attack: (a, b) => compareNames(a.names[1], b.names[1]),
  wins: (a, b) => a.w - b.w,
  rate: (a, b) => a.w * b.n - b.w * a.n,
  games: (a, b) => a.n - b.n,
  expected: (a, b) => a.expected - b.expected,
  chemistry: (a, b) => a.chemistry - b.chemistry,
  perTen: (a, b) => a.chemistry / a.n - b.chemistry / b.n,
};

export function sortPartnerships(teams, column = "wins", ascending = false) {
  const compare = comparePartnerships[column];
  const direction = ascending ? 1 : -1;
  return [...teams].sort((a, b) =>
    direction * compare(a, b) ||
    ((column === "chemistry" || column === "perTen") && b.n - a.n) ||
    b.w - a.w || a.n - b.n ||
    comparePartnerships.defence(a, b) || comparePartnerships.attack(a, b),
  );
}

const weekMs = 7 * 24 * 60 * 60 * 1000;

export function weeklyRecap(matches, now) {
  const recap = { games: 0, goals: 0, upset: null, gain: null, partnership: null };
  const gains = new Map();
  const winningPairs = new Map();
  for (const match of matches) {
    if (match.played <= now - weekMs || match.played > now) continue;
    recap.games++;
    recap.goals += match.a + match.b;
    if (match.upset < 0.5 && (!recap.upset || match.upset < recap.upset.upset)) {
      recap.upset = match;
    }

    const size = match.players.length / 2;
    const winner = match.a > match.b ? 0 : 1;
    match.players.forEach((name, i) => {
      const role = size === 1 ? roles[0] : roles[1 + (i % 2)];
      const id = JSON.stringify([key(name), role]);
      const entry = gains.get(id) ?? { name, role, tenths: 0 };
      const sign = Math.floor(i / size) === winner ? 1 : -1;
      entry.tenths += sign * Math.round(match.delta * 10);
      gains.set(id, entry);
    });

    if (size === 2) {
      const names = match.players.slice(winner * size, winner * size + size);
      const id = JSON.stringify(names.map(key));
      const pair = winningPairs.get(id) ?? { names, w: 0 };
      pair.w++;
      winningPairs.set(id, pair);
    }
  }

  const [gain] = [...gains.values()].sort((a, b) =>
    b.tenths - a.tenths || compareNames(a.name, b.name) || compareNames(a.role, b.role),
  );
  if (gain?.tenths > 0) recap.gain = { name: gain.name, role: gain.role, elo: gain.tenths / 10 };
  const [partnership] = [...winningPairs.values()].sort((a, b) =>
    b.w - a.w || comparePartnerships.defence(a, b) || comparePartnerships.attack(a, b),
  );
  recap.partnership = partnership ?? null;
  return recap;
}
