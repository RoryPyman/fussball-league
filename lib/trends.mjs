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
