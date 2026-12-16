import { PdfButton } from "./PdfButton";
import { listYears, storeYear, type SavedYear } from "./yearStore";
import { newYear, problem, type Year } from "./annualFinance";
import { AnnualResults, Purchases } from "./Annual";
import { Plan } from "./Plan";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Compass,
  Calculator,
  FolderOpen,
  ChartNoAxesCombined,
  ArrowUpRight,
  Check,
  ShieldCheck,
  LogOut,
  Wallet,
  Clock,
  CalendarDays,
} from "lucide-react";
import {
  calculate,
  initial,
  validate,
  type Input,
  type Choice,
} from "./finance";
import { local, supabase, logEvent, type Saved, type Event } from "./data";
import "./style.css";
const money = (n: number) =>
  new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(n) + " ₽";
const months = (n: number | null) => (n === null ? "Недостижимо" : `${n} мес.`);
const names: Record<Choice, string> = {
  now: "Купить сейчас",
  later: "Купить позже",
  cheaper: "Купить дешевле",
};
const extra = {
  annual_plan_opened: "Открытия плана",
  annual_purchase_added: "Добавления покупок",
  annual_plan_calculated: "Расчёты плана",
  annual_plan_saved: "Сохранения плана",
  purchase_added_to_annual_plan: "Переносы из расчёта",
  pdf_export_started: "Запуски PDF",
  pdf_export_generated: "Созданные PDF",
  pdf_export_failed: "Ошибки PDF",
};
function App() {
  const [page, setPage] = useState(() =>
      ["calculator", "saved", "metrics"].includes(location.hash.slice(1))
        ? location.hash.slice(1)
        : "calculator",
    ),
    [input, setInput] = useState<Input>(initial),
    [result, setResult] = useState(false),
    [choice, setChoice] = useState<Choice>("now"),
    [cheap, setCheap] = useState(160000),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false),
    [saved, setSaved] = useState<Saved[]>([]),
    [events, setEvents] = useState<Event[]>([]),
    [user, setUser] = useState<string | null>(null),
    [admin, setAdmin] = useState(false),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [auth, setAuth] = useState(false),
    [metricMode, setMetricMode] = useState(true);
  const [dates, setDates] = useState({ single: "", annual: "" });
  const [annualMode, mode] = useState(false),
    [year, setYear] = useState<Year>(newYear),
    [ready, showYear] = useState(false);
  const [years, setYears] = useState<SavedYear[]>([]),
    [yearConfirm, askYear] = useState(false);
  const annualCalc = useRef(crypto.randomUUID());
  const yearId = useRef<string>(crypto.randomUUID()),
    yearRequest = useRef(crypto.randomUUID());
  function openYear(v: SavedYear) {
    yearId.current = v.id;
    yearRequest.current = crypto.randomUUID();
    setInput((i) => ({ ...i, ...v.input }));
    setResult(false);
    update({ items: v.purchases, start: v.start_month });
    navigate("calculator");
    switchMode(true);
  }
  async function saveYear() {
    if (lock.current) return;
    if (supabase && !user) {
      askYear(false);
      setAuth(true);
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const { income, expenses, savings, target, goal, educational } = input;
      await storeYear({
        id: yearId.current,
        input: { income, expenses, savings, target, goal, educational },
        purchases: year.items,
        start_month: year.start,
        updated_at: new Date().toISOString(),
        is_educational: educational,
        request_id: yearRequest.current,
        ...(user ? { user_id: user } : {}),
      });
      askYear(false);
      listRevision.current++;
      setYears([]);
      setNotice("План сохранён в «Мои сценарии».");
      await event("annual_plan_saved");
    } catch {
      setError("Не удалось сохранить план. Проверьте подключение и повторите.");
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  const transferred = useRef(false);
  const update = (y: Year) => {
    setYear(y);
    showYear(false);
    setError("");
    setNotice("");
  };
  function switchMode(v: boolean) {
    setError("");
    setNotice("");
    mode(v);
    if (v && !annualMode) {
      annualCalc.current = crypto.randomUUID();
      void event("annual_plan_opened");
    }
    if (!v) transferred.current = false;
  }
  function transfer() {
    if (transferred.current) return;
    if (year.start !== newYear().start) {
      setError(
        "Период открытого плана отличается от текущего. Добавьте покупку вручную в нужный месяц.",
      );
      return;
    }
    if (r.delay > 12) {
      setError("Покупка выходит за горизонт 12 месяцев. Измените срок.");
      return;
    }
    transferred.current = true;
    update({
      ...year,
      items: [
        ...year.items,
        {
          id: crypto.randomUUID(),
          title: input.purchase,
          cost: r.cost,
          month: r.delay,
        },
      ],
    });
    void event("purchase_added_to_annual_plan");
    switchMode(true);
  }
  const [savedKey, setSavedKey] = useState(""),
    key = JSON.stringify([input, choice, cheap]);
  const draftId = useRef(crypto.randomUUID()),
    identity = useRef<string | null | undefined>(undefined);
  const calcId = useRef(crypto.randomUUID()),
    editId = useRef<string | null>(null),
    started = useRef(false),
    lock = useRef(false),
    requestId = useRef(crypto.randomUUID());
  useEffect(() => {
    if (!supabase) return;
    const refresh = async () => {
      const { data } = await supabase!.auth.getSession();
      const nextUser = data.session?.user.id || null;
      if (identity.current !== nextUser) {
        const previous = identity.current;
        identity.current = nextUser;
        setSaved([]);
        setYears([]);
        setEvents([]);
        setAdmin(false);
        if (previous) {
          annualCalc.current = crypto.randomUUID();
          yearId.current = crypto.randomUUID();
          yearRequest.current = crypto.randomUUID();
          askYear(false);
          setConfirm(false);
          setSavedKey("");
          mode(false);
          setYear(newYear());
          showYear(false);
          transferred.current = false;
          setInput(initial);
          setResult(false);
          setChoice("now");
          setCheap(160000);
          editId.current = null;
          draftId.current = crypto.randomUUID();
          calcId.current = crypto.randomUUID();
          requestId.current = crypto.randomUUID();
          started.current = false;
          setNotice("");
          setPage("calculator");
        }
      }
      setUser(nextUser);
      if (data.session) {
        const { data: role } = await supabase!
          .from("admins")
          .select("user_id")
          .eq("user_id", data.session.user.id)
          .maybeSingle();
        if (identity.current === nextUser) setAdmin(!!role);
      } else setAdmin(false);
    };
    void refresh();
    const { data } = supabase.auth.onAuthStateChange(() => {
      void refresh();
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const event = async (kind: string, c?: Choice) => {
    if (supabase && !user) return;
    try {
      await logEvent({
        id: crypto.randomUUID(),
        calculation_id:
          kind.startsWith("annual_") || (annualMode && kind.startsWith("pdf_"))
            ? annualCalc.current
            : calcId.current,
        kind,
        is_educational: input.educational,
        choice: c,
        created_at: new Date().toISOString(),
      });
    } catch {
      setNotice("Не удалось записать событие аналитики. Проверьте соединение.");
    }
  };
  const change = (key: keyof Input, value: string | boolean) => {
    showYear(false);
    if (key === "educational") {
      annualCalc.current = crypto.randomUUID();
      calcId.current = crypto.randomUUID();
      requestId.current = crypto.randomUUID();
      started.current = false;
      setInput((v) => ({ ...v, educational: Boolean(value) }));
      setResult(false);
      return;
    }
    if (!annualMode && !started.current) {
      started.current = true;
      void event("started");
    }
    setInput((v) => ({
      ...v,
      [key]:
        typeof v[key] === "number"
          ? value === ""
            ? NaN
            : Number(value)
          : value,
    }));
    setResult(false);
    setNotice("");
  };
  const listRevision = useRef(0);
  const load = React.useCallback(async () => {
    const revision = ++listRevision.current;
    setYears([]);
    setSaved([]);
    setError("");
    const viewer = identity.current;
    void listYears()
      .then((v) => {
        if (identity.current === viewer && listRevision.current === revision)
          setYears(v);
      })
      .catch(() => {
        if (identity.current === viewer && listRevision.current === revision)
          setError(
            "Годовые планы недоступны. Проверьте подключение и миграцию базы.",
          );
      });
    try {
      if (supabase) {
        const { data, error } = await supabase
          .from("scenarios")
          .select("*")
          .order("updated_at", { ascending: false });
        if (error) throw error;
        if (identity.current === viewer && listRevision.current === revision)
          setSaved(data || []);
      } else setSaved(local.list());
    } catch {
      setError("Не удалось загрузить сценарии. Попробуйте ещё раз.");
    }
  }, []);
  const navigate = (p: string) => {
    location.hash = p;
    setPage(p);
    setError("");
    if (p === "saved") void load();
    if (p === "metrics") void loadMetrics();
  };
  const loadMetrics = React.useCallback(async () => {
    try {
      if (supabase) {
        const rows: Event[] = [];
        for (let offset = 0; offset < 10000; offset += 1000) {
          const { data, error } = await supabase
            .from("events")
            .select("*")
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .range(offset, offset + 999);
          if (error) throw error;
          rows.push(...(data || []));
          if (!data || data.length < 1000) break;
        }
        setEvents(rows);
      } else setEvents(local.events());
    } catch {
      setError("Не удалось загрузить журнал событий.");
    }
  }, []);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setDates({
      ...dates,
      [annualMode ? "annual" : "single"]: new Date().toLocaleDateString(
        "ru-RU",
      ),
    });
    setError("");
    if (annualMode) {
      const why = problem(input, year);
      if (why) {
        setError(why);
        return;
      }
      showYear(true);
      void event("annual_plan_calculated");
      return;
    }
    const err = validate(input);
    if (err) {
      setError(err);
      return;
    }
    if (!Number.isFinite(cheap) || cheap <= 0 || cheap >= input.cost) {
      setError(
        "Цена более дешёвой покупки должна быть больше нуля и меньше исходной.",
      );
      return;
    }
    if (!started.current) {
      started.current = true;
      void event("started");
    }
    void event("completed");
    setResult(true);
  };
  const save = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      if (supabase && !user)
        throw new Error("Войдите, чтобы сохранить сценарий.");
      const row: Saved = {
        id: editId.current || draftId.current,
        input,
        choice,
        cheap_cost: cheap,
        updated_at: new Date().toISOString(),
        is_educational: input.educational,
        request_id: requestId.current,
        ...(user ? { user_id: user } : {}),
      };
      if (supabase) {
        const { error } = await supabase
          .from("scenarios")
          .upsert(row, { onConflict: "id" });
        if (error) throw error;
      } else local.save(row);
      editId.current = row.id;
      setSavedKey(key);
      await event("saved", choice);
      setConfirm(false);
      setNotice("Сценарий сохранён. Его можно открыть в «Мои сценарии».");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Сохранение не удалось. Проверьте соединение и повторите.",
      );
      await event("save_error", choice);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const open = (s: Saved) => {
    switchMode(false);
    showYear(false);
    setSavedKey(JSON.stringify([s.input, s.choice, s.cheap_cost]));
    setInput(s.input);
    setChoice(s.choice);
    setCheap(s.cheap_cost);
    editId.current = s.id;
    calcId.current = crypto.randomUUID();
    requestId.current = crypto.randomUUID();
    started.current = false;
    setResult(false);
    setPage("calculator");
    setNotice("Сценарий открыт для редактирования.");
  };
  useEffect(() => {
    const sync = () => {
      const p = location.hash.slice(1);
      if (["calculator", "saved", "metrics"].includes(p)) {
        setPage(p);
        if (p === "saved" && user) void load();
        if (p === "metrics" && admin) void loadMetrics();
      }
    };
    window.addEventListener("hashchange", sync);
    sync();
    return () => window.removeEventListener("hashchange", sync);
  }, [user, admin, load, loadMetrics]);
  const r = calculate(input, choice, cheap),
    filtered = events.filter((e) => e.is_educational === metricMode),
    count = (kind: string) =>
      new Set(
        filtered.filter((e) => e.kind === kind).map((e) => e.calculation_id),
      ).size;
  return (
    <div className="app">
      <aside>
        <a className="brand" href="#calculator">
          <span className="brand-icon">
            <Compass size={25} />
          </span>
          финансовый
          <br />
          компас<span className="brand-dot">.</span>
        </a>
        <div className="nav-label">ВАШИ ФИНАНСЫ</div>
        <nav>
          {[
            ["calculator", "Калькулятор", Calculator],
            ["saved", "Мои сценарии", FolderOpen],
            ...(!supabase || admin
              ? [["metrics", "Панель метрик", ChartNoAxesCombined]]
              : []),
          ].map(([p, label, Icon]) => (
            <button
              type="button"
              key={String(p)}
              className={page === p ? "active" : ""}
              onClick={() => navigate(String(p))}
            >
              {React.createElement(Icon as typeof Calculator, { size: 20 })}
              {String(label)}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <ShieldCheck size={23} />
          <strong>Планы под вашим контролем</strong>
          <p>Спокойные решения начинаются с понятных цифр.</p>
          <small>Учебный проект · MVP</small>
        </div>
      </aside>
      <main>
        <header>
          <span>
            Личные финансы /{" "}
            <b>
              {page === "calculator"
                ? "Калькулятор"
                : page === "saved"
                  ? "Мои сценарии"
                  : "Панель метрик"}
            </b>
          </span>
          <button
            type="button"
            className="account"
            onClick={() => (user ? supabase?.auth.signOut() : setAuth(true))}
          >
            {user ? (
              <LogOut size={17} />
            ) : (
              <span className="avatar" aria-hidden="true">
                Г
              </span>
            )}
            {user ? "Выйти" : supabase ? "Войти" : "Учебный режим"}
          </button>
        </header>
        <div className="content">
          {!supabase && (
            <div className="demo">
              <span>УЧЕБНЫЙ РЕЖИМ</span> Данные хранятся только в этом браузере.
              Supabase не подключён.
            </div>
          )}
          {supabase && (
            <div className="demo">
              <span>SUPABASE</span>
              {user
                ? "Вы вошли. Сценарии доступны только вашему аккаунту."
                : "Войдите для сохранения сценариев и записи событий."}
            </div>
          )}
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          {notice && (
            <div className="notice" role="status">
              {notice}
            </div>
          )}
          {page === "calculator" && (
            <>
              <div className="modes">
                {["Оценить покупку", "План на год"].map((v, i) => (
                  <button
                    type="button"
                    key={v}
                    aria-pressed={annualMode === !!i}
                    onClick={() => switchMode(!!i)}
                  >
                    {v}
                  </button>
                ))}
              </div>
              {annualMode ? (
                <div className="page-title">
                  <h1>План на год</h1>
                  <p>
                    Оцените, как крупные покупки повлияют на ваши накопления и
                    финансовые цели
                  </p>
                </div>
              ) : (
                <div className="intro">
                  <div>
                    <div className="eyebrow">БОЛЬШИЕ ПЛАНЫ. ЯСНЫЕ РЕШЕНИЯ.</div>
                    <h1>
                      Покупка сегодня.
                      <br />
                      <span>Что будет завтра?</span>
                    </h1>
                    <p>
                      Посмотрите, как крупная покупка повлияет на накопления,
                      <br className="desktop" /> сохранив привычный уровень
                      жизни.
                    </p>
                  </div>
                  <div className="compass-art">
                    <Compass strokeWidth={0.8} />
                    <span>Держите курс на свои цели</span>
                  </div>
                </div>
              )}
              {(!annualMode || !ready) && (
                <form onSubmit={submit}>
                  <div className="form-grid">
                    <section className="card">
                      <div className="section-title">
                        <span className="icon-box">
                          <Wallet size={21} />
                        </span>
                        <div>
                          <h2>Ваша отправная точка</h2>
                          <p>Средние суммы за один месяц</p>
                        </div>
                      </div>
                      <div className="two">
                        <Field
                          label="Ежемесячный доход"
                          value={input.income}
                          onChange={(v) => change("income", v)}
                        />
                        <Field
                          label="Ежемесячные расходы"
                          value={input.expenses}
                          onChange={(v) => change("expenses", v)}
                        />
                      </div>
                      <Field
                        label="Текущие накопления"
                        value={input.savings}
                        onChange={(v) => change("savings", v)}
                      />
                      <div className="free">
                        <span>Свободные средства в месяц</span>
                        <strong>
                          {Number.isFinite(input.income - input.expenses)
                            ? money(input.income - input.expenses)
                            : "—"}
                        </strong>
                      </div>
                      <p className="hint">
                        Эта сумма будет пополнять накопления. Привычные расходы
                        остаются прежними.
                      </p>
                    </section>
                    {annualMode ? (
                      <Purchases year={year} update={update} log={event} />
                    ) : (
                      <section className="card">
                        <div className="section-title">
                          <span className="icon-box">
                            <CalendarDays size={21} />
                          </span>
                          <div>
                            <h2>Что планируете купить?</h2>
                            <p>Добавьте покупку, которую обдумываете</p>
                          </div>
                        </div>
                        <Field
                          label="Название покупки"
                          value={input.purchase}
                          onChange={(v) => change("purchase", v)}
                          text
                        />
                        <div className="two">
                          <Field
                            label="Стоимость покупки"
                            value={input.cost}
                            onChange={(v) => change("cost", v)}
                          />
                          <Field
                            label="Купить позже, через"
                            value={input.months}
                            onChange={(v) => change("months", v)}
                            unit="мес."
                          />
                        </div>
                        <Field
                          label="Цена более дешёвого варианта"
                          value={cheap}
                          onChange={(v) => {
                            setCheap(v === "" ? NaN : Number(v));
                            setResult(false);
                          }}
                        />
                        <p className="hint">
                          Сравним покупку сейчас, через указанный срок и вариант
                          по вашей сниженной цене.
                        </p>
                      </section>
                    )}
                    <section className="card goal">
                      <div className="section-title">
                        <span className="icon-box">
                          <Compass size={21} />
                        </span>
                        <div>
                          <h2>
                            Финансовая цель <small>необязательно</small>
                          </h2>
                          <p>Узнайте, сдвинется ли срок её достижения</p>
                        </div>
                      </div>
                      <div className="two">
                        <Field
                          label="Название цели"
                          value={input.goal}
                          onChange={(v) => change("goal", v)}
                          text
                        />
                        <Field
                          label="Целевая сумма накоплений"
                          value={input.target}
                          onChange={(v) => change("target", v)}
                        />
                      </div>
                    </section>
                  </div>
                  <div className="form-footer">
                    <label className="checkbox">
                      <input
                        type="checkbox"
                        checked={input.educational}
                        disabled={!supabase}
                        onChange={(e) =>
                          change("educational", e.target.checked)
                        }
                      />
                      Учебный расчёт
                    </label>
                    <button className="primary" type="submit">
                      {annualMode
                        ? "Рассчитать план"
                        : "Рассчитать последствия"}{" "}
                      <Calculator size={18} />
                    </button>
                  </div>
                </form>
              )}
              {annualMode && ready && (
                <>
                  <AnnualResults
                    b={input}
                    year={year}
                    edit={() => showYear(false)}
                  />
                  <div className="actions">
                    <PdfButton
                      log={event}
                      report={{
                        input,
                        cheap,
                        choice,
                        date: annualMode ? dates.annual : dates.single,
                        year: annualMode ? year : undefined,
                      }}
                    />
                    <button
                      type="button"
                      className="primary"
                      onClick={() => askYear(true)}
                    >
                      Сохранить план
                    </button>
                  </div>
                </>
              )}
              {!annualMode && result && (
                <section className="results" aria-label="Результат расчёта">
                  <div className="eyebrow">ВАШ ФИНАНСОВЫЙ ПРОГНОЗ</div>
                  <h2>
                    {r.affordable
                      ? `${names[choice]}: останется ${money(r.balance!)}.`
                      : "Для этой покупки пока недостаточно накоплений."}
                  </h2>
                  <p>
                    {r.affordable
                      ? `Привычные расходы сохраняются. ${r.recovery === null ? "При таком доходе накопления не восстановятся." : `Возврат к исходным накоплениям после покупки: ${months(r.recovery)}`}`
                      : `На дату покупки доступно ${money(r.available)}. Не хватает ${money(r.cost - r.available)}. Покупка за счёт накоплений недоступна.`}
                  </p>
                  <div className="metrics">
                    <Metric
                      label="После покупки"
                      value={
                        r.balance === null ? "Недоступно" : money(r.balance)
                      }
                    />
                    <Metric label="Восстановление" value={months(r.recovery)} />
                    <Metric
                      label="Запас расходов"
                      value={
                        r.reserve === null
                          ? "—"
                          : `${r.reserve.toLocaleString("ru-RU", { maximumFractionDigits: 1 })} мес.`
                      }
                    />
                    <Metric
                      label="До цели от сегодня"
                      value={
                        input.target ? months(r.goalMonths) : "Цель не задана"
                      }
                    />
                  </div>
                  {input.target > 0 && (
                    <p>
                      Без покупки: {months(r.baseline)}. Цель означает наличие
                      целевой суммы с учётом оплаты покупки; временное
                      достижение до покупки не считается.
                    </p>
                  )}
                  <div className="choices">
                    {(["now", "later", "cheaper"] as Choice[]).map((c) => {
                      const x = calculate(input, c, cheap);
                      return (
                        <button
                          type="button"
                          key={c}
                          className={`scenario ${choice === c ? "selected" : ""}`}
                          onClick={() => setChoice(c)}
                        >
                          <span>
                            {names[c]} {choice === c && <Check size={18} />}
                          </span>
                          <strong>{money(x.cost)}</strong>
                          <small>
                            {x.delay ? `Через ${x.delay} мес.` : "Сегодня"}
                          </small>
                          <hr />
                          <p>
                            Остаток{" "}
                            <b>
                              {x.balance === null
                                ? "Недоступно"
                                : money(x.balance)}
                            </b>
                          </p>
                          <p>
                            До цели{" "}
                            <b>{input.target ? months(x.goalMonths) : "—"}</b>
                          </p>
                        </button>
                      );
                    })}
                  </div>
                  <div className="actions">
                    <PdfButton
                      log={event}
                      report={{
                        input,
                        cheap,
                        choice,
                        date: annualMode ? dates.annual : dates.single,
                        year: annualMode ? year : undefined,
                      }}
                    />
                    <button
                      type="button"
                      className="secondary"
                      onClick={transfer}
                    >
                      Добавить в план на год
                    </button>
                    <button
                      type="button"
                      className="primary"
                      onClick={() => setConfirm(true)}
                    >
                      Сохранить выбранный вариант
                    </button>
                  </div>
                  <Plan
                    key={key}
                    input={input}
                    choice={choice}
                    cheap={cheap}
                    log={event}
                    calc={calcId.current}
                    scenario={user && key === savedKey ? editId.current : null}
                  />
                  <p className="hint">
                    Без инфляции, доходности и процентов. Сроки округлены вверх
                    до полных месяцев.
                  </p>
                </section>
              )}
              <div className="bottom-note">
                <ShieldCheck size={17} /> Ваши цифры — для ваших решений. Расчёт
                не является финансовой рекомендацией.
              </div>
            </>
          )}
          {page === "saved" && (
            <>
              <div className="page-title">
                <h1>Мои сценарии</h1>
                <p>Вернитесь к планам, когда будете готовы.</p>
              </div>
              <button
                type="button"
                onClick={() => void load()}
                className="secondary"
              >
                Обновить
              </button>
              <div className="saved-list">
                {years.map((v) => (
                  <section className="card saved" key={v.id}>
                    <div>
                      <small>
                        План на год · {v.start_month} ·{" "}
                        {v.is_educational ? "Учебный" : "Реальный"}
                      </small>
                      <h2>
                        {v.purchases.map((p) => p.title).join(", ") ||
                          "Без покупок"}
                      </h2>
                    </div>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => openYear(v)}
                    >
                      Открыть план
                    </button>
                  </section>
                ))}
                {!saved.length && !years.length && (
                  <section className="card">
                    <FolderOpen />
                    <h2>Здесь появятся ваши планы</h2>
                    <p>Рассчитайте покупку и подтвердите сохранение.</p>
                  </section>
                )}
                {saved.map((s) => (
                  <section className="card saved" key={s.id}>
                    <div>
                      <small>
                        Отдельная покупка ·{" "}
                        {s.is_educational ? "Учебный" : "Реальный"} ·{" "}
                        {new Date(s.updated_at).toLocaleDateString("ru-RU")}
                      </small>
                      <h2>{s.input.purchase}</h2>
                      <p>
                        {names[s.choice]} ·{" "}
                        {money(
                          s.choice === "cheaper" ? s.cheap_cost : s.input.cost,
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => open(s)}
                    >
                      Открыть и изменить <ArrowUpRight size={17} />
                    </button>
                  </section>
                ))}
              </div>
            </>
          )}
          {page === "metrics" && supabase && !admin && (
            <section className="card">
              <h1>Панель метрик</h1>
              <p>
                Панель доступна только администратору. Войдите в аккаунт с этой
                ролью.
              </p>
            </section>
          )}
          {page === "metrics" && (!supabase || admin) && (
            <>
              <h1>Панель метрик</h1>
              <p>
                {supabase
                  ? "Общая аналитика · доступ администратора"
                  : "Локальная учебная аналитика этого браузера"}
              </p>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={metricMode}
                  onChange={(e) => setMetricMode(e.target.checked)}
                />
                Учебные записи (снимите для реальных)
              </label>
              <button
                type="button"
                className="secondary"
                onClick={() => void loadMetrics()}
              >
                Обновить
              </button>
              <div className="metrics">
                {[
                  ["started", "Начатые"],
                  ["completed", "Завершённые"],
                  ["saved", "Сохранённые"],
                ].map(([k, l]) => (
                  <Metric key={k} label={l} value={String(count(k))} />
                ))}
                <Metric
                  label="Ошибки сохранения"
                  value={String(
                    filtered.filter((e) => e.kind === "save_error").length,
                  )}
                />
              </div>
              <section className="card">
                <h2>Как считаются показатели</h2>
                <p>
                  Источник всех метрик — журнал events, с фильтром
                  is_educational. Начатые, завершённые и сохранённые:
                  COUNT(DISTINCT calculation_id) для started, completed и saved.
                  Ошибки: COUNT(*) для save_error.
                </p>
                <p>
                  Распределение: последний saved каждого calculation_id, число
                  выбранных вариантов / число таких расчётов × 100%.
                </p>
                {(() => {
                  const latest = new Map<string, Event>();
                  [...filtered]
                    .sort(
                      (a, b) =>
                        a.created_at.localeCompare(b.created_at) ||
                        a.id.localeCompare(b.id),
                    )
                    .filter((e) => e.kind === "saved")
                    .forEach((e) => {
                      latest.set(e.calculation_id, e);
                    });
                  return Object.entries(names).map(([c, n]) => (
                    <p key={c}>
                      {n}:{" "}
                      {
                        [...latest.values()].filter((e) => e.choice === c)
                          .length
                      }{" "}
                      (
                      {latest.size
                        ? Math.round(
                            ([...latest.values()].filter((e) => e.choice === c)
                              .length /
                              latest.size) *
                              100,
                          )
                        : 0}
                      %)
                    </p>
                  ));
                })()}
                <p className="hint">
                  В облаке показаны последние 10 000 событий. Для полного аудита
                  используйте SQL из README.
                </p>
                <h2>Планы и календарь</h2>
                {[
                  "savings_plan_viewed",
                  "savings_plan_updated",
                  "calendar_export_started",
                  "calendar_export_retried",
                  "calendar_export_succeeded",
                  "calendar_export_failed",
                ].map((k, j) => (
                  <p key={k}>
                    {
                      [
                        "Просмотры",
                        "Изменения",
                        "Попытки",
                        "Повторы",
                        "Успехи",
                        "Ошибки",
                      ][j]
                    }{" "}
                    · {filtered.filter((e) => e.kind === k).length}{" "}
                    <small>events · COUNT(*) · {k}</small>
                  </p>
                ))}
                <p>
                  Успешность = успехи / попытки × 100% ·{" "}
                  {filtered.some((e) => e.kind === "calendar_export_started")
                    ? Math.round(
                        (100 *
                          filtered.filter(
                            (e) => e.kind === "calendar_export_succeeded",
                          ).length) /
                          filtered.filter(
                            (e) => e.kind === "calendar_export_started",
                          ).length,
                      ) + "%"
                    : "нет попыток"}
                </p>
                <h2>Годовой план и PDF</h2>
                {Object.entries(extra).map(([k, title]) => (
                  <p key={k}>
                    {title} · {filtered.filter((e) => e.kind === k).length}{" "}
                    <small>events · COUNT(*) · {k}</small>
                  </p>
                ))}
                <details>
                  <summary>
                    Проверить исходные записи ({filtered.length})
                  </summary>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Событие</th>
                          <th>Расчёт</th>
                          <th>Вариант</th>
                          <th>Время</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((e) => (
                          <tr key={e.id}>
                            <td>{e.kind}</td>
                            <td>{e.calculation_id}</td>
                            <td>{e.choice || "—"}</td>
                            <td>
                              {new Date(e.created_at).toLocaleString("ru-RU")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </section>
            </>
          )}
        </div>
      </main>
      {yearConfirm && (
        <div className="overlay">
          <section role="dialog" aria-modal="true" className="modal">
            <h2>Сохранить план?</h2>
            <p>
              {year.start} · Покупок — {year.items.length}. Повторное сохранение
              обновляет этот план.
            </p>
            {error && <p role="alert">{error}</p>}
            <div className="modal-actions">
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => askYear(false)}
              >
                Отмена
              </button>
              <button
                type="button"
                className="primary"
                disabled={busy}
                onClick={() => void saveYear()}
              >
                Подтвердить
              </button>
            </div>
          </section>
        </div>
      )}
      {confirm && (
        <div className="overlay">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="Подтверждение сохранения"
          >
            <h2>Сохранить сценарий?</h2>
            <p>
              {input.purchase} · {names[choice]} · {money(r.cost)}
            </p>
            <p>
              {input.educational ? "Учебная" : "Реальная"} запись.{" "}
              {editId.current
                ? "Существующий сценарий будет обновлён."
                : "Сможете вернуться и изменить данные."}
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => setConfirm(false)}
              >
                Отмена
              </button>
              <button
                type="button"
                className="primary"
                disabled={busy}
                onClick={() => void save()}
              >
                {busy ? "Сохраняем…" : "Подтвердить"}
              </button>
            </div>
          </section>
        </div>
      )}
      {auth && (
        <div className="overlay">
          <form
            className="modal"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!supabase) {
                setAuth(false);
                return;
              }
              setBusy(true);
              const { error } = await supabase.auth.signInWithPassword({
                email,
                password,
              });
              setBusy(false);
              if (error) setError(error.message);
              else setAuth(false);
            }}
          >
            <h2>{supabase ? "Вход в аккаунт" : "Учебный режим"}</h2>
            {supabase ? (
              <>
                <label>
                  Email
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <label>
                  Пароль
                  <input
                    type="password"
                    minLength={8}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </label>
                <p>
                  Это учебная версия. Войдите по тестовым email и паролю,
                  которые выдал автор проекта.
                </p>
              </>
            ) : (
              <p>
                Подключите Supabase через переменные окружения для авторизации и
                реальных данных.
              </p>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="modal-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => setAuth(false)}
              >
                Закрыть
              </button>
              {supabase && (
                <button type="submit" className="primary" disabled={busy}>
                  Войти
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
function Field({
  label,
  value,
  onChange,
  text = false,
  unit = "₽",
}: {
  label: string;
  value: number | string;
  onChange: (v: string) => void;
  text?: boolean;
  unit?: string;
}) {
  return (
    <label className="field">
      {label}
      <span className="input-wrap">
        <input
          required={text ? label === "Название покупки" : true}
          type={text ? "text" : "number"}
          min={text ? undefined : 0}
          step={text ? undefined : "any"}
          value={
            typeof value === "number" && !Number.isFinite(value) ? "" : value
          }
          onChange={(e) => onChange(e.target.value)}
        />
        {!text && <span>{unit}</span>}
      </span>
    </label>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
