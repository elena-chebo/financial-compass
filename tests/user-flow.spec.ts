import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});
test("расчёт, подтверждение, повторное открытие и редактирование", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Рассчитать последствия" }).click();
  await expect(page.getByLabel("Результат расчёта")).toContainText("300 000 ₽");
  await page
    .getByRole("button", { name: "Сохранить выбранный вариант" })
    .click();
  await page.getByRole("button", { name: "Отмена", exact: true }).click();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("compass-scenarios") || "[]").length,
    ),
  ).toBe(0);
  await page
    .getByRole("button", { name: "Сохранить выбранный вариант" })
    .click();
  await page
    .getByRole("button", { name: "Подтвердить", exact: true })
    .evaluate((el) => {
      (el as HTMLButtonElement).click();
      (el as HTMLButtonElement).click();
    });
  await page.getByRole("button", { name: "Мои сценарии", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Новый ноутбук" }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Открыть и изменить" }).click();
  await page.getByLabel("Название покупки", { exact: true }).fill("Камера");
  await page.getByRole("button", { name: "Рассчитать последствия" }).click();
  await page
    .getByRole("button", { name: "Сохранить выбранный вариант" })
    .click();
  await page.getByRole("button", { name: "Подтвердить", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: "Мои сценарии", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Камера" })).toHaveCount(1);
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("compass-scenarios") || "[]").length,
    ),
  ).toBe(1);
});
test("ошибка сохранения отображается и можно повторить", async ({ page }) => {
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw Error("storage unavailable");
    };
  });
  await page.getByRole("button", { name: "Рассчитать последствия" }).click();
  await page
    .getByRole("button", { name: "Сохранить выбранный вариант" })
    .click();
  await page.getByRole("button", { name: "Подтвердить", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Подтвердить", exact: true }),
  ).toBeEnabled();
});
test("мобильный экран без горизонтальной прокрутки", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("button", { name: "Рассчитать последствия" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Рассчитать последствия" }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("скриншоты для визуальной проверки", async ({ page }) => {
  await page.screenshot({ path: "test-results/desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
});
test("план на мобильном экране", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Рассчитать последствия" }).click();
  await page.locator(".scenario").nth(1).click();
  await expect(page.locator(".schedule tbody tr")).toHaveCount(3);
  await page.getByLabel("Ежемесячное пополнение").fill("40000");
  await expect(page.locator(".plan")).toContainText("не успеть");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("план на год, общий бюджет, перенос, редактирование и удаление", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.getByLabel("Ежемесячный доход").fill("300000");
  await click("План на год");
  await click("+ Добавить покупку");
  const item = page.locator(".purchases fieldset");
  await item.first().locator("input").first().fill("Ремонт");
  await item.first().locator("input").last().fill("20000");
  await click("Оценить покупку");
  await expect(page.getByLabel("Ежемесячный доход")).toHaveValue("300000");
  await click("Рассчитать последствия");
  await page.locator(".scenario").nth(2).click();
  await page.getByText("Добавить в план на год").evaluate((el) => {
    (el as HTMLElement).click();
    (el as HTMLElement).click();
  });
  await expect(item).toHaveCount(2);
  await expect(item.last().locator("select")).toHaveValue("0");
  await expect(item.last().locator("input").last()).toHaveValue("160000");
  await expect(item.first().locator("input").first()).toHaveValue("Ремонт");
  await item.first().locator("input").last().fill("10000");
  await click("Рассчитать план");
  await expect(page.locator(".annual")).toContainText("170 000 ₽");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "test-results/annual.png", fullPage: true });
  await click("Изменить план");
  await click("Удалить покупку 1");
  await expect(item).toHaveCount(1);
  await click("Оценить покупку");
  await page.locator(".scenario").nth(1).click();
  await click("Добавить в план на год");
  await expect(item.last().locator("select")).toHaveValue("3");
});
test("сохранение, открытие и изменение годового плана", async ({ page }) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("План на год");
  await click("+ Добавить покупку");
  for (const title of ["Стол", "Кресло"]) {
    const inputs = page.locator(".purchases input");
    await inputs.first().fill(title);
    await inputs.last().fill("8500");
    await click("Рассчитать план");
    await click("Сохранить план");
    await click("Подтвердить");
    await page.reload();
    await click("Мои сценарии");
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await click("Открыть план");
    await expect(inputs.first()).toHaveValue(title);
  }
});
test("PDF обоих режимов и настройки конфиденциальности", async ({ page }) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.getByLabel("Ежемесячный доход").fill("223457");
  await page.getByLabel("Ежемесячные расходы").fill("123456");
  await page.getByLabel("Текущие накопления").fill("523459");
  await click("Рассчитать последствия");
  for (const mode of ["single", "annual"]) {
    if (mode === "annual") {
      await click("Добавить в план на год");
      for (let i = 1; i <= 17; i++) {
        await click("+ Добавить покупку");
        const fields = page.locator(".purchases fieldset").last();
        await fields
          .locator("input")
          .first()
          .fill("Мебель для комнаты " + i);
        await fields.locator("input").last().fill("80000");
        await fields.locator("select").selectOption(String(1 + (i % 12)));
      }
      await click("Рассчитать план");
    }
    for (const include of [true, false]) {
      await click("Скачать PDF");
      const check = page.getByLabel("Включить мои доходы", { exact: false });
      await expect(check).not.toBeChecked();
      if (include) await check.check();
      const download = page.waitForEvent("download", { timeout: 10000 });
      await click("Скачать");
      const file = await download;
      expect(await file.failure()).toBeNull();
      await file.saveAs("test-results/" + mode + "-" + include + ".pdf");
    }
  }
});
test("аналитика PDF и плана без финансовых параметров", async ({ page }) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Рассчитать последствия");
  await click("Добавить в план на год");
  await click("+ Добавить покупку");
  await click("Удалить покупку 2");
  await click("Рассчитать план");
  await click("Сохранить план");
  await click("Подтвердить");
  await page.route("**/*DejaVuSans*.ttf*", (route) => route.abort());
  await click("Скачать PDF");
  await click("Скачать");
  await expect(page.getByRole("dialog")).toContainText(
    "Не удалось создать PDF",
  );
  await page.unroute("**/*DejaVuSans*.ttf*");
  const dl = page.waitForEvent("download");
  await click("Скачать");
  await dl;
  const events = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("compass-events") || "[]"),
  );
  expect(JSON.stringify(events)).not.toMatch(/ноутбук|200000|500000|120000/);
  expect(events.map((e: { kind: string }) => e.kind)).toEqual(
    expect.arrayContaining([
      "annual_plan_opened",
      "annual_purchase_added",
      "annual_plan_calculated",
      "annual_plan_saved",
      "purchase_added_to_annual_plan",
      "pdf_export_started",
      "pdf_export_generated",
      "pdf_export_failed",
    ]),
  );
  await click("Панель метрик");
  await expect(page.getByText("Созданные PDF · 1")).toBeVisible();
});
test("план без покупок и приватность минимума", async ({ page }) => {
  await page.getByRole("button", { name: "План на год", exact: true }).click();
  await page.getByLabel("Текущие накопления").fill("523459");
  await page.getByText("Рассчитать план").click();
  await page.getByText("Скачать PDF").click();
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Скачать", exact: true }).click();
  await (await dl).saveAs("test-results/empty.pdf");
});
test("контроль Р01 в интерфейсе и детализация графика", async ({ page }) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("План на год");
  await page.getByLabel("Ежемесячный доход").fill("300000");
  await page.getByLabel("Ежемесячные расходы").fill("180000");
  for (const [title, price, month] of [
    ["Отпуск", "400000", "2"],
    ["Телефон", "100000", "5"],
    ["Ремонт", "300000", "9"],
  ]) {
    await click("+ Добавить покупку");
    const row = page.locator(".purchases fieldset").last();
    await row.locator("input").first().fill(title);
    await row.locator("input").last().fill(price);
    await row.locator("select").selectOption(month);
  }
  await page.screenshot({ path: "test-results/year-form.png", fullPage: true });
  await click("Рассчитать план");
  await page.locator(".chart select").selectOption("2");
  await expect(page.locator(".chart")).toContainText("340 000 ₽");
  await expect(page.locator(".annual")).toContainText("1 140 000 ₽");
  await expect(page.locator(".annual")).toContainText("6 мес.");
  await page.screenshot({
    path: "test-results/year-result.png",
    fullPage: true,
  });
  await page.locator(".chart summary").click();
  await expect(page.locator(".chart tbody tr")).toHaveCount(13);
});
