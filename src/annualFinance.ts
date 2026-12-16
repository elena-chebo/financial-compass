import type { Input } from "./finance";
export type Budget = Omit<Input, "purchase" | "months" | "cost">;
export type Purchase = {
  id: string;
  title: string;
  cost: number;
  month: number;
};
export type Year = { start: string; items: Purchase[] };
export const newYear = (d = new Date()): Year => ({
  start: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"),
  items: [],
});
export function label(start: string, n: number, short = false) {
  const [y, m] = start.split("-").map(Number),
    d = new Date(y, m - 1 + n, 1);
  return (
    (n === 0 && !short ? "Сейчас · " : "") +
    d.toLocaleString("ru-RU", { month: short ? "short" : "long" }) +
    " " +
    (short ? String(d.getFullYear()).slice(-2) : d.getFullYear())
  );
}
export const rub = (x: number) =>
  x.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " ₽";
const cents = (x: number) => Math.round(x * 100);
const valid = (n: number) => n >= 0 && n <= 1e12 && cents(n) / 100 === n;
export function problem(b: Budget, y: Year) {
  if (![b.income, b.expenses, b.savings, b.target].every(valid))
    return "Введите суммы от 0 до 1 трлн ₽ с точностью до копейки.";
  if (b.target && !b.goal.trim()) return "Укажите название цели.";
  if (
    y.items.some(
      (p) =>
        !p.title.trim() ||
        !valid(p.cost) ||
        !p.cost ||
        !Number.isInteger(p.month) ||
        p.month < 0 ||
        p.month > 12,
    )
  )
    return "Проверьте название, месяц и стоимость каждой покупки (от 0,01 до 1 трлн ₽).";
  if (
    !Number.isSafeInteger(
      y.items.reduce((s, p) => s + cents(p.cost), 12 * cents(b.expenses)),
    )
  )
    return "Общая сумма слишком велика для точного расчёта.";
  return "";
}
export function annual(b: Budget, y: Year) {
  const error = problem(b, y);
  if (error) throw Error(error);
  const free = cents(b.income) - cents(b.expenses);
  const spends = Array<number>(13).fill(0);
  for (const p of y.items) spends[p.month] += cents(p.cost);
  let total = 0;
  const rows = spends.map((cost, n) => {
    total += cost;
    const base = cents(b.savings) + free * n;
    return {
      n,
      date: label(y.start, n),
      base: base / 100,
      balance: (base - total) / 100,
      cost: cost / 100,
    };
  });
  const min = Math.min(...rows.map((r) => r.balance));
  function stable(field: "base" | "balance") {
    if (!b.target) return null;
    // First point after the last dip below the target.
    for (let i = 12; i >= 0; i--)
      if (rows[i][field] < b.target) return i === 12 ? null : i + 1;
    return 0;
  }
  const goal = stable("balance"),
    baseline = stable("base");
  return {
    rows,
    total: total / 100,
    free: free / 100,
    min,
    reserve: b.expenses ? min / b.expenses : null,
    goal,
    baseline,
    delay: goal !== null && baseline !== null ? goal - baseline : null,
  };
}
export type Forecast = ReturnType<typeof annual>;
export function summary(b: Budget, f: Forecast) {
  const end = f.rows[12];
  const term = (n: number | null) =>
    n === null
      ? "За пределами 12 месяцев"
      : n === 0
        ? "Сейчас"
        : f.rows[n].date + " (" + n + " мес.)";
  return [
    ["Всего покупок", rub(f.total)],
    ["Через 12 месяцев", rub(end.balance)],
    ["Без покупок", rub(end.base)],
    ["Минимальный остаток", rub(f.min)],
    ...(f.reserve === null
      ? []
      : [
          [
            "Минимальный запас",
            f.min < 0
              ? "Нет запаса · дефицит"
              : f.reserve.toLocaleString("ru-RU", {
                  maximumFractionDigits: 2,
                }) + " мес.",
          ],
        ]),
    ...(b.target
      ? [
          ["Цель без покупок", term(f.baseline)],
          ["Цель с покупками", term(f.goal)],
          [
            "Задержка",
            f.delay === null
              ? f.baseline === null
                ? "Оба срока за горизонтом"
                : "Более " + (12 - f.baseline) + " мес."
              : f.delay
                ? f.delay + " мес."
                : "Без задержки",
          ],
        ]
      : []),
  ];
}
export const warnings = (f: Forecast) => [
  ...(f.free < 0
    ? ["Расходы превышают доход. Накопления уменьшаются каждый месяц."]
    : []),
  ...f.rows
    .filter((r) => r.balance < 0)
    .map(
      (r) =>
        r.date +
        " — дефицит " +
        rub(-r.balance) +
        ". Средств недостаточно, кредит не предусмотрен.",
    ),
];
