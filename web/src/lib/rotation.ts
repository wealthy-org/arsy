export type Config = {
  weight24h: number;     // weight of the latest day in the score, the rest goes to the 7-day mean
  horizonDays: number;   // how long a new position must be able to repay its switching cost
  marginPct: number;     // extra gain required over that horizon, in percent of capital
  cooldownDays: number;  // minimum days between moves
  performanceFee: number;
};

export const CONFIG: Config = { weight24h: 0.6, horizonDays: 7, marginPct: 0.2, cooldownDays: 3, performanceFee: 0.1 };

/** history: daily APY in percent, oldest first. */
export type Series = { id: string; fee: number; history: number[] };

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function score(history: number[], cfg = CONFIG) {
  return cfg.weight24h * history[history.length - 1] + (1 - cfg.weight24h) * mean(history.slice(-7));
}

/** Percent of capital lost by moving: half the position is swapped at each pool's fee tier. Excludes gas and slippage. */
export const switchCost = (fromFee: number, toFee: number) => (fromFee + toFee) / 2;

export function decide(current: Series, candidates: Series[], daysSinceMove: number, cfg = CONFIG) {
  const best = candidates.reduce((m, c) => (score(c.history, cfg) > score(m.history, cfg) ? c : m), current);
  const gain = ((score(best.history, cfg) - score(current.history, cfg)) * cfg.horizonDays) / 365;
  const cost = switchCost(current.fee, best.fee);
  const move = best.id !== current.id && daysSinceMove >= cfg.cooldownDays && gain > cost + cfg.marginPct;
  return { move, target: best, gain, cost };
}

export type Move = { day: number; from: string; to: string; cost: number };

/** Replays the rule over aligned daily series. Decides on day i, earns day i + 1, so it never sees the future. */
export function backtest(series: Series[], cfg = CONFIG) {
  const days = series[0].history.length;
  const upTo = (s: Series, i: number): Series => ({ ...s, history: s.history.slice(0, i + 1) });
  const daily = (apy: number) => (apy / 365) * (1 - cfg.performanceFee);

  let held = series.reduce((m, s) => (s.history[0] > m.history[0] ? s : m));
  let since = cfg.cooldownDays;
  let total = 0;
  const moves: Move[] = [];
  const curve = [0];
  for (let i = 0; i < days - 1; i++) {
    const d = decide(upTo(held, i), series.map((s) => upTo(s, i)), since, cfg);
    if (d.move) {
      moves.push({ day: i, from: held.id, to: d.target.id, cost: d.cost });
      held = series.find((s) => s.id === d.target.id)!;
      total -= d.cost;
      since = 0;
    }
    total += daily(held.history[i + 1]);
    curve.push(total);
    since++;
  }
  const hold = series.map((s) => ({ id: s.id, total: s.history.slice(1).reduce((a, x) => a + daily(x), 0) }));
  return { total, moves, hold, curve, days: days - 1 };
}
