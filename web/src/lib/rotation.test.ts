import test from "node:test";
import assert from "node:assert/strict";
import { backtest, decide, score } from "./rotation.ts";

const flat = (id: string, apy: number, n = 14, fee = 0.3) => ({ id, fee, history: Array<number>(n).fill(apy) });

test("score blends the latest day with the 7-day mean", () => {
  assert.equal(score([10, 10, 10, 10, 10, 10, 80]), 0.6 * 80 + 0.4 * 20);
});

test("moves when the extra yield repays cost plus margin", () => {
  const d = decide(flat("a", 20), [flat("a", 20), flat("b", 90)], 10);
  assert.equal(d.move, true);
  assert.equal(d.target.id, "b");
});

test("stays for a small lead", () => {
  assert.equal(decide(flat("a", 20), [flat("b", 30)], 10).move, false);
});

test("respects the cooldown", () => {
  assert.equal(decide(flat("a", 20), [flat("b", 200)], 1).move, false);
});

test("backtest cannot use the next day's data", () => {
  const spikeLast = { id: "b", fee: 0.3, history: [1, 1, 1, 5000] };
  assert.equal(backtest([flat("a", 20, 4), spikeLast]).moves.length, 0);
});

test("backtest charges the switching cost and the performance fee", () => {
  const rises = { id: "b", fee: 0.3, history: [0, 100, 100] };
  const r = backtest([flat("a", 36.5, 3), rises]);
  assert.equal(r.moves.length, 1);
  assert.ok(Math.abs(r.total - (0.09 - 0.3 + (100 / 365) * 0.9)) < 1e-9);
});
