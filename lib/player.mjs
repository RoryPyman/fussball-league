import { key, roles } from "./league.mjs";

// Games arrive newest first. All scores and changes use the selected player's perspective.
export function playerReport(name, matches) {
  const target = key(name),
    partners = new Map(),
    opponents = new Map(),
    recent = [];
  let streak = 0,
    firstWon,
    closeWins = 0,
    closeLosses = 0;
  function count(map, n, won) {
    const id = key(n);
    if (!map.has(id)) map.set(id, { name: n, w: 0, l: 0 });
    map.get(id)[won ? "w" : "l"]++;
  }
  let games = 0;
  const form = { games: 0, actual: 0, expected: 0 };
  for (const g of matches) {
    const index = g.players.findIndex((n) => key(n) === target);
    if (index < 0) continue;
    const mid = g.players.length / 2,
      side = index < mid ? 0 : 1;
    const [x, y] = side ? [g.b, g.a] : [g.a, g.b];
    const won = x > y;
    if (form.games < 10) {
      form.games++;
      form.actual += Number(won);
      form.expected += side ? 1 - g.winChanceA : g.winChanceA;
    }
    if (!games) firstWon = won;
    if (streak === games && won === firstWon) streak++;
    games++;
    if (Math.abs(x - y) === 1) {
      if (won) closeWins++;
      else closeLosses++;
    }
    const partner = mid === 2 ? g.players[index ^ 1] : null;
    const rivals = side ? g.players.slice(0, mid) : g.players.slice(mid);
    if (partner) count(partners, partner, won);
    rivals.forEach((n) => count(opponents, n, won));
    if (recent.length < 5)
      recent.push({
        id: g.id,
        played: g.played,
        role: roles[mid === 1 ? 0 : 1 + (index % 2)],
        x,
        y,
        partner,
        rivals,
        delta: won ? g.delta : -g.delta,
      });
  }
  const teammate = [...partners.values()].sort(
    (a, b) => b.w + b.l - a.w - a.l || b.w - a.w,
  )[0];
  const rival = [...opponents.values()]
    .filter((p) => p.l > 0)
    .sort((a, b) => b.l - a.l || a.w - b.w)[0];
  return { recent, teammate, rival, streak, firstWon, closeWins, closeLosses, form };
}
