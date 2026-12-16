import { test, expect } from "@playwright/test";
test.describe.configure({ mode: "serial" });

test("driver search, signatures, PDF verification and mixed storage work through Vue", async ({
  page,
  request,
}, testInfo) => {
  await request.post("/api/actions", {
    data: { kind: "demo", command: "reset" },
  });
  await page.goto("/stations");
  await expect(page.getByText("Найдено АЗС: 2")).toBeVisible();
  await page.getByLabel("Только в наличии").check();
  await expect(page.getByText("Найдено АЗС: 0")).toBeVisible();

  await page.getByRole("link", { name: "Демонстрация", exact: true }).click();
  const happy = page
    .locator(".scenarios section")
    .filter({
      has: page.getByRole("heading", {
        name: "Одна партия в продаже",
        exact: true,
      }),
    });
  await happy.getByRole("button", { name: "Выполнить", exact: true }).click();
  await expect(
    page.getByText("Наличие опубликовано на два часа.", { exact: true }),
  ).toBeVisible({ timeout: 30000 });

  await page.getByRole("link", { name: "Поставки", exact: true }).click();
  const first = page
    .locator(".delivery-card")
    .filter({
      has: page.getByRole("heading", { name: "DELIVERY-001", exact: true }),
    });
  await first.getByText("История подтверждений · 5").click();
  await expect(
    first.getByText("Регистрация партии", { exact: true }),
  ).toBeVisible();
  await expect(
    first.getByText("Обновление продажи", { exact: true }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Демонстрация", exact: true }).click();
  await page
    .getByRole("button", { name: "Сверить паспорт с реестром", exact: true })
    .click();
  await expect(
    page.getByText("Отпечаток паспорта совпадает с реестром.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Изменённый PDF", exact: true })
    .click();
  await expect(
    page.getByText("Отпечаток паспорта не совпадает с записью в реестре.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Открыть паспорт качества" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Отсутствующий PDF", exact: true })
    .click();
  await expect(
    page.getByText("Файл паспорта недоступен.", { exact: true }),
  ).toBeVisible();

  const mixed = page
    .locator(".scenarios section")
    .filter({
      has: page.getByRole("heading", {
        name: "Смешение двух партий",
        exact: true,
      }),
    });
  await mixed.getByRole("button", { name: "Выполнить", exact: true }).click();
  await expect(
    page.getByText("Наличие опубликовано на два часа.", { exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await page.getByRole("link", { name: "АЗС", exact: true }).click();
  await page.getByLabel("Марка или партия").fill("BATCH-95-002");
  await page.getByLabel("Только в наличии").check();
  await expect(page.locator(".station-card")).toHaveCount(1);
  await expect(page.getByText(/Смешанное хранение/)).toBeVisible();
  for (const id of ["BATCH-95-001", "BATCH-95-002"]) {
    const panel = page
      .locator(".passport-panel")
      .filter({
        has: page.locator("summary").filter({ hasText: "Партия " + id }),
      });
    await panel.locator("summary").first().click();
    await expect(
      panel.getByText("Показатели партии " + id, { exact: true }),
    ).toBeVisible();
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: testInfo.outputPath("stations-mixed.png"),
    fullPage: true,
  });
});

test("expiry and withdrawal remove availability, and participants can revoke keys", async ({
  page,
  request,
}) => {
  await request.post("/api/actions", {
    data: { kind: "demo", command: "mixed" },
  });
  await request.post("/api/actions", {
    data: { kind: "demo", command: "expiry", boundary: "at" },
  });
  await page.goto("/stations");
  await expect(
    page.getByText("Срок наличия истёк", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Только в наличии").check();
  await expect(page.locator(".station-card")).toHaveCount(0);
  await page.getByLabel("Только в наличии").uncheck();
  await page
    .getByRole("button", { name: "Обновить наличие", exact: true })
    .click();
  await expect(page.getByText("В наличии", { exact: true })).toBeVisible({
    timeout: 30000,
  });
  await page
    .getByRole("button", { name: "Снять с продажи", exact: true })
    .click();
  await expect(page.getByText("Снято с продажи", { exact: true })).toBeVisible({
    timeout: 30000,
  });
  await page.getByRole("link", { name: "Участники", exact: true }).click();
  const hose = page
    .locator(".participants article")
    .filter({
      has: page.getByRole("heading", { name: "HOSE-01", exact: true }),
    });
  await hose
    .getByRole("button", { name: "Отозвать ключ", exact: true })
    .click();
  await expect(hose.getByText("Ключ отозван", { exact: true })).toBeVisible({
    timeout: 30000,
  });
  await hose
    .getByRole("button", { name: "Восстановить ключ", exact: true })
    .click();
  await expect(hose.getByText("Ключ активен", { exact: true })).toBeVisible({
    timeout: 30000,
  });
});
