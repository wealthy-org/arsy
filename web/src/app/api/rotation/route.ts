import { history } from "@/lib/llama";
import { backtest, CONFIG, score } from "@/lib/rotation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { dates, series } = await history();
    if (dates.length < 8) return Response.json({ error: "Not enough shared history yet." }, { status: 503 });
    const result = backtest(series);
    const pick = (better: (a: number, b: number) => boolean) => result.hold.reduce((m, h) => (better(h.total, m.total) ? h : m)).id;
    const curveOf = (id: string) => {
      let sum = 0;
      return series.find((s) => s.id === id)!.history.map((apy, i) => (i ? (sum += (apy / 365) * (1 - CONFIG.performanceFee)) : 0));
    };
    const best = pick((a, b) => a > b);
    const worst = pick((a, b) => a < b);

    return Response.json({
      dates,
      apy: Object.fromEntries(series.map((s) => [s.id, s.history])),
      curves: { rotation: result.curve, best: curveOf(best), worst: curveOf(worst) },
      config: CONFIG,
      from: dates[0],
      to: dates.at(-1),
      scores: series.map((s) => ({ id: s.id, day: s.history.at(-1), score: score(s.history) })),
      total: result.total,
      days: result.days,
      hold: result.hold,
      moves: result.moves.map((m) => ({ ...m, date: dates[m.day] })),
    });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "DefiLlama history did not load." }, { status: 502 });
  }
}
