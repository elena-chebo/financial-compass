import { jsPDF } from "jspdf";
import fontUrl from "dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url";
import {
  annual,
  label,
  rub,
  summary,
  warnings,
  type Year,
} from "./annualFinance";
import { calculate, type Input, type Choice } from "./finance";
import { geometry } from "./Annual";

export type Report = {
  input: Input;
  choice: Choice;
  cheap: number;
  year?: Year;
  date: string;
};
export async function download(
  { input: b, choice, cheap, year, date }: Report,
  include: boolean,
) {
  const pdf = new jsPDF({
    format: "a4",
    unit: "mm",
    compress: true,
    putOnlyUsedFonts: true,
  });
  const resp = await fetch(fontUrl);
  if (!resp.ok) throw Error("font");
  const bytes = new Uint8Array(await resp.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  pdf.addFileToVFS("Compass.ttf", btoa(binary));
  pdf.addFont("Compass.ttf", "Compass", "normal");
  pdf.setFont("Compass");
  const ink = "#193f35",
    green = "#1b6951",
    grey = "#536b66";
  let y = 0,
    page = 0;
  function header() {
    if (page++) pdf.addPage();
    pdf.setFillColor(ink).rect(0, 0, 210, 25, "F");
    pdf
      .setFontSize(16)
      .setTextColor("#ffffff")
      .text("Финансовый компас", 16, 16);
    pdf.setFontSize(10).text(date, 194, 16, { align: "right" });
    pdf
      .setTextColor(grey)
      .setFontSize(9)
      .text("Расчёт носит прогнозный характер", 16, 286)
      .text(String(page), 194, 286, { align: "right" });
    y = 38;
  }
  function room(h: number) {
    if (y + h > 276) header();
  }
  function line(s: string, size = 11, color = ink) {
    const step = size * 0.48;
    pdf.setFontSize(size);
    for (const part of pdf.splitTextToSize(s.replace(/\s+/g, " "), 176)) {
      room(step);
      pdf.setTextColor(color).setFontSize(size).text(part, 16, y);
      y += step;
    }
    y += 2;
  }
  function heading(s: string) {
    room(20);
    y += 3;
    line(s, 14, green);
  }
  function row(k: string, v: string) {
    pdf.setFontSize(10);
    if (pdf.getTextWidth(k) > 87 || pdf.getTextWidth(v) > 84) {
      line(k + " · " + v);
      return;
    }
    room(10);
    pdf.setFillColor("#eef5f1").rect(16, y - 5, 178, 8, "F");
    pdf
      .setTextColor(ink)
      .setFontSize(10)
      .text(k, 19, y)
      .text(v, 191, y, { align: "right" });
    y += 9;
  }
  header();
  line(year ? "План на год" : "Оценка покупки", 20);
  if (include) {
    row("Доход в месяц", rub(b.income));
    row("Расходы в месяц", rub(b.expenses));
    row("Исходные накопления", rub(b.savings));
  }
  if (b.target) line("Цель «" + b.goal + "» · " + rub(b.target));
  if (year) {
    const f = annual(b, year);
    line(
      label(year.start, 0).replace("Сейчас · ", "") +
        " — " +
        label(year.start, 12),
    );
    for (const [k, v] of summary(b, f))
      row(
        k,
        !include &&
          [b.savings, b.income, b.expenses].some((x) => x > 0 && v === rub(x))
          ? "Скрыто по настройке"
          : v,
      );
    room(86);
    heading("Динамика накоплений");
    const g = geometry(f, b.target, !include);
    const x = (n: number) => 16 + n * 14.8;
    const py = (v: number) => y + 3 + g.y(v) * 0.21;
    pdf.setDrawColor("#bccdc8").line(16, py(0), 194, py(0));
    if (b.target)
      pdf.setDrawColor("#a36a11").line(16, py(b.target), 194, py(b.target));
    for (const key of ["base", "balance"] as const) {
      pdf
        .setDrawColor(key === "base" ? grey : green)
        .setLineWidth(0.7)
        .setLineDashPattern(key === "base" ? [2, 1] : [], 0);
      for (let i = include ? 1 : 2; i <= 12; i++)
        pdf.line(x(i - 1), py(f.rows[i - 1][key]), x(i), py(f.rows[i][key]));
    }
    pdf.setLineDashPattern([], 0);
    for (const r of f.rows) {
      if (!include && !r.n) continue;
      if (r.cost)
        pdf.setFillColor("#b36c32").circle(x(r.n), py(r.balance), 1.2, "F");
      if (r.n % 3 === 0 || (!include && r.n === 1))
        pdf
          .setFontSize(8)
          .text(r.n ? label(year.start, r.n, true) : "Старт", x(r.n), y + 55, {
            align: r.n === 12 ? "right" : r.n ? "center" : "left",
          });
    }
    y += 61;
    line(
      "Сплошная линия — с покупками, пунктир — без них. Точки — месяцы покупок." +
        (b.target ? " Золотая линия — цель." : ""),
      9,
      grey,
    );
    if (warnings(f).length) {
      heading("Обратите внимание");
      for (const w of warnings(f)) line(w, 10, "#923d2f");
    }
    heading("Покупки · " + year.items.length);
    for (const p of [...year.items].sort((a, c) => a.month - c.month))
      row(p.title, label(year.start, p.month) + " · " + rub(p.cost));
  } else {
    line(b.purchase, 15);
    const names = {
      now: "Купить сейчас",
      later: "Купить позже",
      cheaper: "Купить дешевле",
    };
    const term = (n: number | null) =>
      n === null ? "Недостижимо" : n + " мес.";
    const selected = calculate(b, choice, cheap);
    line(
      "Выбранный вариант — " + names[choice] + " · " + rub(selected.cost),
      12,
      green,
    );
    if (b.target) line("Без покупки до цели — " + term(selected.baseline));
    for (const k of ["now", "later", "cheaper"] as const) {
      const r = calculate(b, k, cheap);
      room(58);
      heading(
        names[k] +
          (r.delay ? " через " + term(r.delay) : "") +
          " · " +
          rub(r.cost),
      );
      if (!r.affordable) {
        line("Недостаточно средств на дату покупки.", 11, "#923d2f");
        continue;
      }
      row("Остаток", rub(r.balance!));
      row("Восстановление", term(r.recovery));
      row(
        "Запас расходов",
        r.reserve === null
          ? "—"
          : r.reserve.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) +
              " мес.",
      );
      if (b.target) row("До цели с покупкой", term(r.goalMonths));
    }
  }
  pdf.save(year ? "year.pdf" : "purchase.pdf");
}
