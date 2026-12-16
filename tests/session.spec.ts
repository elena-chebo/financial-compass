import { test, expect } from "@playwright/test";
test("гость, авторизация, сохранение через Supabase SDK и выход (имитация API)", async ({
  page,
}) => {
  const user = {
    id: "00000000-0000-4000-8000-000000000001",
    email: "tester@example.invalid",
  };
  let saved: Record<string, unknown> | null = null;
  const events: Record<string, string>[] = [];
  await page.route("https://annual.invalid/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    const respond = (json: unknown) => route.fulfill({ status: 200, json });
    if (url.pathname.endsWith("/token"))
      return respond({
        user,
        access_token: "mock-access",
        refresh_token: "mock-refresh",
        expires_in: 3600,
        token_type: "bearer",
      });
    if (url.pathname.endsWith("/logout")) return respond({});
    if (url.pathname.endsWith("/events")) {
      events.push(req.postDataJSON());
      return respond([]);
    }
    if (url.pathname.endsWith("/annual_plans")) {
      if (req.method() === "GET") return respond(saved ? [saved] : []);
      saved = req.postDataJSON();
      return respond(saved);
    }
    return respond([]);
  });
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("План на год");
  await click("+ Добавить покупку");
  await page.locator(".purchases input").first().fill("Секретное название");
  await page.locator(".purchases input").last().fill("87654");
  await click("Рассчитать план");
  await expect(page.getByText("Скачать PDF")).toBeEnabled();
  await click("Сохранить план");
  await click("Подтвердить");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Пароль").fill("mock-only");
  await page.locator(".modal button.primary").click();
  await expect(page.getByText("Выйти")).toBeVisible();
  await click("Сохранить план");
  await click("Подтвердить");
  await expect
    .poll(() => events.map((e) => e.kind))
    .toContain("annual_plan_saved");
  expect(JSON.stringify(events)).not.toMatch(/Секретное|87654/);
  await click("Мои сценарии");
  await click("Открыть план");
  await expect(page.locator(".purchases input").first()).toHaveValue(
    "Секретное название",
  );
  await page.locator(".purchases input").last().fill("99999");
  await click("Рассчитать план");
  await click("Сохранить план");
  await click("Подтвердить");
  await expect(page.getByText("План сохранён", { exact: false })).toBeVisible();
  await click("Мои сценарии");
  await click("Открыть план");
  await expect(page.locator(".purchases input").last()).toHaveValue("99999");
  await click("Выйти");
  await click("План на год");
  await expect(page.locator(".purchases input")).toHaveCount(0);
});
