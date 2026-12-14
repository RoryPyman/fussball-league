import { STARTING_ELO, eloWinChance, key, teamElo } from "./league.mjs";

export function predictMatchup(lineup, ratingsByName) {
  if (![2, 4].includes(lineup.length) || lineup.some((name) => !name)) return null;
  const names = lineup.map(key);
  if (new Set(names).size !== names.length) return null;

  const size = lineup.length / 2;
  const ratings = names.map((name, index) => ratingsByName.get(name)?.[size === 1 ? 0 : 1 + (index % 2)]);
  const elo = ratings.map((rating) => rating?.elo ?? STARTING_ELO);
  const teams = [teamElo(...elo.slice(0, size)), teamElo(...elo.slice(size))];
  return { teams, winChanceA: eloWinChance(...teams) };
}

export function balanceMatchup(lineup, ratingsByName) {
  const original = predictMatchup(lineup, ratingsByName);
  if (!original || lineup.length !== 4) return lineup;

  let best = lineup;
  let smallestGap = Math.abs(original.teams[0] - original.teams[1]);
  for (const defender of lineup) {
    for (const attacker of lineup) {
      if (attacker === defender) continue;
      const [first, second] = lineup.filter((name) => name !== defender && name !== attacker);
      for (const candidate of [[defender, attacker, first, second], [defender, attacker, second, first]]) {
        const { teams } = predictMatchup(candidate, ratingsByName);
        const gap = Math.abs(teams[0] - teams[1]);
        if (gap < smallestGap) {
          best = candidate;
          smallestGap = gap;
        }
      }
    }
  }
  return best;
}
