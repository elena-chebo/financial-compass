import { it, expect } from "vitest";
import { annual, problem } from "../src/annualFinance";
import { initial } from "../src/finance";
const b = { ...initial, income: 300000, expenses: 180000 };
const year = (...pairs: number[][]) => ({
  start: "2026-12",
  items: pairs.map(([month, cost], i) => ({
    month,
    cost,
    id: String(i),
    title: "Тест",
  })),
});
it("контрольный год", () => {
  const f = annual(b, year([2, 400000], [5, 100000], [9, 300000]));
  expect(f).toMatchObject({
    total: 800000,
    free: 120000,
    min: 340000,
    baseline: 5,
    goal: 11,
    delay: 6,
  });
  expect(f.rows[12]).toMatchObject({ base: 1940000, balance: 1140000 });
});
it("без покупок и без цели", () => {
  const f = annual({ ...b, target: 0 }, year());
  expect(f.goal).toBeNull();
  expect(f.rows.every((r) => r.base === r.balance)).toBe(true);
});
it("сейчас до пополнения, январь следующего года", () => {
  const f = annual(b, year([0, 600000]));
  expect(f.rows[0].balance).toBe(-100000);
  expect(f.rows[1]).toMatchObject({ date: "январь 2027", balance: 20000 });
});
it("несколько покупок в последний месяц, временное достижение", () => {
  const f = annual(b, year([12, 500000], [12, 500000]));
  expect(f.rows[12].balance).toBe(940000);
  expect(f.goal).toBeNull();
  expect(annual(b, year([7, 500000])).goal).toBe(9);
});
it("отрицательный поток, нулевые расходы, достигнутая цель", () => {
  expect(annual({ ...b, income: 0 }, year()).min).toBe(-1660000);
  expect(annual({ ...b, expenses: 0, target: 500000 }, year())).toMatchObject({
    reserve: null,
    goal: 0,
  });
});
it("копейки и недопустимые значения", () => {
  expect(annual(b, year([1, 0.1], [1, 0.2])).total).toBe(0.3);
  for (const p of [
    [13, 1],
    [0, -5],
    [2, NaN],
  ])
    expect(problem(b, year(p))).toBeTruthy();
});
