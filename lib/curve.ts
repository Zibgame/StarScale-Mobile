/** A smooth curve through the points that never overshoots them: the same as on the site (insights-math.ts). */
export const monotone = (values: number[]): ((x: number) => number) => {
  const n = values.length;
  if (n < 2) return () => values[0] ?? 0;
  const delta = values.slice(1).map((value, index) => value - values[index]!), slope = Array.from({ length: n }, () => 0);
  slope[0] = delta[0]!; slope[n - 1] = delta[n - 2]!;
  for (let i = 1; i < n - 1; i++) slope[i] = delta[i - 1]! * delta[i]! <= 0 ? 0 : (delta[i - 1]! + delta[i]!) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (delta[i] === 0) { slope[i] = 0; slope[i + 1] = 0; continue; }
    const a = slope[i]! / delta[i]!, b = slope[i + 1]! / delta[i]!, h = Math.hypot(a, b);
    if (h > 3) { slope[i] = (3 * a * delta[i]!) / h; slope[i + 1] = (3 * b * delta[i]!) / h; }
  }
  return (x) => {
    const at = Math.min(Math.max(x, 0), n - 1), i = Math.min(Math.floor(at), n - 2), t = at - i, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * values[i]! + (t3 - 2 * t2 + t) * slope[i]! + (-2 * t3 + 3 * t2) * values[i + 1]! + (t3 - t2) * slope[i + 1]!;
  };
};
/** Many days: each point is the mean of its neighbours, so that the line shows the trend; the figures stay the real ones. */
export function calmed(values: number[]) {
  const half = values.length > 80 ? 3 : values.length > 45 ? 2 : values.length > 20 ? 1 : 0;
  return !half ? values : values.map((_, index) => { let sum = 0, weight = 0; for (let k = -half; k <= half; k++) { const one = values[index + k]; if (one === undefined) continue; const w = half + 1 - Math.abs(k); sum += one * w; weight += w; } return sum / weight; });
}
