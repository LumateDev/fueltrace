import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
const pdf = readFileSync(
  new URL("../../data/passports/PASSPORT-001.pdf", import.meta.url),
);
test("a newly registered batch goes through a user-created shipment to sale at the second station", async ({
  page,
  request,
}, testInfo) => {
  const suffix = randomUUID().slice(0, 8).toUpperCase();
  const batchId = "UI-" + suffix;
  const deliveryId = "SHIP-" + suffix;
  const created = await request.post("/api/batches", {
    multipart: {
      number: batchId,
      grade: "AI-95",
      passport: {
        name: "passport.pdf",
        mimeType: "application/pdf",
        buffer: pdf,
      },
    },
  });
  expect(created.status()).toBe(201);
  expect(
    (
      await request.post("/api/actions", {
        data: { kind: "demo", command: "reset" },
      })
    ).ok(),
  ).toBeTruthy();
  await page.goto("/deliveries");
  await page.getByText("Оформить отгрузку", { exact: true }).click();
  await page.getByLabel("Номер отгрузки", { exact: true }).fill(deliveryId);
  await page.getByLabel("Партия", { exact: true }).selectOption(batchId);
  await page
    .getByLabel("Отсек бензовоза", { exact: true })
    .selectOption("TRUCK-01-C1");
  await page
    .getByLabel("Сливной рукав", { exact: true })
    .selectOption("HOSE-01");
  await page
    .getByLabel("АЗС назначения", { exact: true })
    .selectOption("STATION-02");
  await page
    .getByRole("button", { name: "Создать отгрузку", exact: true })
    .click();
  const card = page.locator(".delivery-card").filter({
    has: page.getByRole("heading", { name: deliveryId, exact: true }),
  });
  await expect(card).toBeVisible({ timeout: 30000 });
  await card
    .getByRole("button", { name: "Подтвердить слив", exact: true })
    .click();
  await card
    .getByRole("button", { name: "Принять топливо", exact: true })
    .click();
  await expect(card.getByText("Принята на АЗС", { exact: true })).toBeVisible({
    timeout: 30000,
  });
  await page.getByRole("link", { name: "АЗС", exact: true }).click();
  const station = page.locator(".station-card").filter({
    has: page.getByRole("heading", {
      name: "Учебная АЗС «Точка»",
      exact: true,
    }),
  });
  await station
    .getByRole("button", { name: "Опубликовать наличие", exact: true })
    .click();
  await expect(station.getByText("В наличии", { exact: true })).toBeVisible({
    timeout: 30000,
  });
  await page.getByLabel("Только в наличии").check();
  await page.getByLabel("Марка или партия").fill(batchId);
  await expect(page.locator(".station-card")).toHaveCount(1);

  const secondId = "UI2-" + suffix;
  const secondDelivery = "SHIP2-" + suffix;
  const secondPdf = readFileSync(
    new URL("../../data/passports/PASSPORT-002.pdf", import.meta.url),
  );
  expect(
    (
      await request.post("/api/batches", {
        multipart: {
          number: secondId,
          grade: "AI-95",
          passport: {
            name: "second.pdf",
            mimeType: "application/pdf",
            buffer: secondPdf,
          },
        },
      })
    ).status(),
  ).toBe(201);
  expect(
    (
      await request.post("/api/deliveries", {
        data: {
          deliveryId: secondDelivery,
          batchId: secondId,
          compartmentId: "TRUCK-01-C2",
          hoseId: "HOSE-02",
          stationId: "STATION-02",
        },
      })
    ).status(),
  ).toBe(201);
  for (const operation of ["unload", "accept"])
    expect(
      (
        await request.post("/api/actions", {
          data: { kind: "delivery", operation, deliveryId: secondDelivery },
        })
      ).ok(),
    ).toBeTruthy();
  await page.getByLabel("Только в наличии").uncheck();
  await page.getByLabel("Марка или партия").fill("");
  const editor = station.locator(".sale-editor");
  await editor.locator("summary").click();
  await editor.getByRole("checkbox", { name: new RegExp(batchId) }).check();
  await editor.getByRole("checkbox", { name: new RegExp(secondId) }).check();
  await editor
    .getByRole("button", { name: "Опубликовать выбранные партии", exact: true })
    .click();
  await expect(station.getByText(/Смешанное хранение/)).toBeVisible({
    timeout: 30000,
  });

  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Найти топливо", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Марка или партия").fill(batchId);
  await page.getByLabel("Только в наличии").check();
  await expect(page.locator(".station-card")).toHaveCount(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: testInfo.outputPath("new-batch-sale.png"),
    fullPage: true,
  });
});
