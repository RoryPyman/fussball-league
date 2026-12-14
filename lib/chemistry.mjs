export const smallSample = 5;

// Split the axis into evenly sized pages instead of leaving a lone last column.
export function columnPage(count, width, page) {
  const capacity = Math.max(1, Math.floor((width - 124) / 63));
  const pages = Math.max(1, Math.ceil(count / capacity));
  const size = Math.ceil(count / pages);
  const index = Math.min(page, pages - 1);
  return { index, pages, start: index * size, end: Math.min(count, (index + 1) * size) };
}
const signed = new Intl.NumberFormat("en-GB", {
  signDisplay: "exceptZero",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
export const difference = (value) => signed.format(value).replace("-", "−");
export const tone = (value) => Math.abs(value) < 0.05 ? "level" : value > 0 ? "above" : "chem-negative";

// Condition on the recorded pre-game chances. The coefficient of x^k in
// the product of (1 - p + p*x) gives the chance of exactly k wins.
// Only the selected pair needs a distribution. Bound work on long histories.
export function expectedRange(results) {
  const n = results.length;
  if (n > 500) {
    const mean = results.reduce((sum, r) => sum + r.chance, 0);
    const variance = results.reduce((sum, r) => sum + r.chance * (1 - r.chance), 0);
    const half = 1.645 * Math.sqrt(variance);
    return [Math.max(0, Math.round(mean - half)), Math.min(n, Math.round(mean + half))];
  }
  const p = new Float64Array(n + 1);
  p[0] = 1;
  results.forEach(({ chance }, i) => {
    for (let wins = i + 1; wins > 0; wins--)
      p[wins] = p[wins] * (1 - chance) + p[wins - 1] * chance;
    p[0] *= 1 - chance;
  });
  for (let i = 1; i <= n; i++) p[i] += p[i - 1];
  return [0.05, 0.95].map((q) => p.findIndex((v) => v >= q - 1e-12));
}
