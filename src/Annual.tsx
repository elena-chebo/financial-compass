import { useState } from "react";
import {
  annual,
  label,
  rub,
  summary,
  warnings,
  type Budget,
  type Year,
  type Forecast,
} from "./annualFinance";
import "./annual.css";
export function Purchases({
  year,
  update,
  log,
}: {
  year: Year;
  update: (v: Year) => void;
  log: (k: string) => void;
}) {
  return (
    <section className="card purchases">
      <h2>Запланированные покупки</h2>
      {year.items.map((p, i) => {
        const change = (patch: Partial<typeof p>) =>
          update({
            ...year,
            items: year.items.map((a) =>
              a.id === p.id ? { ...p, ...patch } : a,
            ),
          });
        return (
          <fieldset key={p.id}>
            <legend>Покупка {i + 1}</legend>
            <label>
              Название
              <input
                required
                value={p.title}
                onChange={(e) => change({ title: e.target.value })}
              />
            </label>
            <label>
              Стоимость, ₽
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={p.cost || ""}
                onChange={(e) => change({ cost: Number(e.target.value) })}
              />
            </label>
            <label>
              Месяц
              <select
                value={p.month}
                onChange={(e) => change({ month: Number(e.target.value) })}
              >
                {Array.from({ length: 13 }, (_, n) => (
                  <option value={n} key={label(year.start, n)}>
                    {label(year.start, n)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              aria-label={"Удалить покупку " + (i + 1)}
              onClick={() =>
                update({
                  ...year,
                  items: year.items.filter((a) => a.id !== p.id),
                })
              }
            >
              Удалить
            </button>
          </fieldset>
        );
      })}
      <button
        className="secondary"
        type="button"
        onClick={() => {
          update({
            ...year,
            items: [
              ...year.items,
              { id: crypto.randomUUID(), title: "", cost: 0, month: 1 },
            ],
          });
          log("annual_purchase_added");
        }}
      >
        + Добавить покупку
      </button>
      <p className="hint">
        Покупки сейчас вычитаем сразу. В следующие месяцы сначала учитываем
        доход и обычные расходы, затем крупные покупки.
      </p>
    </section>
  );
}
export function geometry(f: Forecast, target: number, hide = false) {
  const values = f.rows.flatMap((r) => [r.balance, r.base]);
  const hi = Math.max(1, target, ...values),
    lo = Math.min(0, ...values);
  const x = (n: number) => 30 + 60 * n,
    y = (v: number) => 212 - (182 * (v - lo)) / (hi - lo);
  const path = (k: "balance" | "base") =>
    f.rows.slice(hide ? 1 : 0).map((r) => [x(r.n), y(r[k])]);
  return { x, y, path };
}
function Chart({
  f,
  target,
  start,
}: {
  f: Forecast;
  target: number;
  start: string;
}) {
  const [n, set] = useState(12);
  const { x, y, path } = geometry(f, target),
    r = f.rows[n];
  return (
    <section className="card chart">
      <h2>Динамика накоплений</h2>
      <p>
        ━ С покупками　┄ Без покупок　{target > 0 && <span>◆ Цель　</span>}●
        Покупка
      </p>
      <svg
        viewBox="0 0 780 245"
        aria-label="Накопления с покупками и без них за 12 месяцев"
      >
        <path d={"M30 " + y(0) + "h720"} stroke="#9aafa6" />
        {target > 0 && (
          <path
            d={"M30 " + y(target) + "h720"}
            stroke="#b17925"
            strokeWidth="3"
          />
        )}
        <polyline
          points={path("base").join(" ")}
          fill="none"
          stroke="#74948e"
          strokeDasharray="9 6"
          strokeWidth="4"
        />
        <polyline
          points={path("balance").join(" ")}
          fill="none"
          stroke="#145541"
          strokeWidth="5"
        />
        {f.rows.map((a) => (
          // biome-ignore lint/a11y/useSemanticElements: HTML buttons are invalid inside SVG. A native select also controls this chart.
          <g
            role="button"
            tabIndex={0}
            aria-label={a.date}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                set(a.n);
              }
            }}
            key={a.n}
            onClick={() => set(a.n)}
            onMouseEnter={() => set(a.n)}
          >
            <rect
              x={x(a.n) - 29}
              y="0"
              width="58"
              height="245"
              fill={n === a.n ? "#21584212" : "transparent"}
            />
            <circle
              cx={x(a.n)}
              cy={y(a.balance)}
              r={a.cost ? 9 : 4}
              fill={a.cost ? "#bb7334" : "#145541"}
            />
            {a.n % 3 === 0 && (
              <text x={x(a.n)} y="239" fontSize="19" textAnchor="middle">
                {a.n ? label(start, a.n, true) : "0"}
              </text>
            )}
          </g>
        ))}
      </svg>
      <label>
        Период
        <select value={n} onChange={(e) => set(+e.target.value)}>
          {f.rows.map((a) => (
            <option key={a.n} value={a.n}>
              {a.date}
            </option>
          ))}
        </select>
      </label>
      <p aria-live="polite">
        С покупками <b>{rub(r.balance)}</b> · Без покупок {rub(r.base)} ·
        Покупки {rub(r.cost)}
      </p>
      <details>
        <summary>По месяцам</summary>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Месяц</th>
                <th>Покупки</th>
                <th>С покупками</th>
                <th>Без покупок</th>
              </tr>
            </thead>
            <tbody>
              {f.rows.map((a) => (
                <tr key={a.n}>
                  <td>{a.date}</td>
                  <td>{rub(a.cost)}</td>
                  <td>{rub(a.balance)}</td>
                  <td>{rub(a.base)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
export function AnnualResults({
  year,
  b,
  edit,
}: {
  year: Year;
  b: Budget;
  edit: () => void;
}) {
  const f = annual(b, year);
  return (
    <section className="results annual" aria-label="Результат плана">
      <h2>
        {f.min < 0
          ? "В плане есть дефицит"
          : "Через год останется " + rub(f.rows[12].balance)}
      </h2>
      {warnings(f).map((w) => (
        <p className="alert" key={w}>
          {w}
        </p>
      ))}
      <div className="metrics">
        {summary(b, f).map(([k, v]) => (
          <div key={k} className="metric">
            <span>{k}</span>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      {b.target > 0 && (
        <p>
          Цель «{b.goal}» · {rub(b.target)}. Учитываем месяц, после которого
          остаток до конца периода не опустится ниже цели.
        </p>
      )}
      <Chart f={f} start={year.start} target={b.target} />
      <button type="button" className="secondary" onClick={edit}>
        Изменить план
      </button>
    </section>
  );
}
