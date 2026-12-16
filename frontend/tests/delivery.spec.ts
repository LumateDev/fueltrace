import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
const source: {
  passports: { batchId: string; grade: string; sha256: string }[];
} = JSON.parse(
  readFileSync(new URL("../../data/example.json", import.meta.url), "utf8"),
);
const pdf = readFileSync(
  new URL("../../data/passports/PASSPORT-001.pdf", import.meta.url),
);
async function fillForm(page: Page, number: string) {
  await page.getByLabel("Номер партии", { exact: true }).fill(number);
  await page
    .getByLabel("Марка бензина", { exact: true })
    .selectOption(source.passports[0]!.grade);
  await page.getByLabel("Паспорт качества PDF", { exact: true }).setInputFiles({
    name: "passport.pdf",
    mimeType: "application/pdf",
    buffer: pdf,
  });
}
test("source batches retain original identifiers, grades and PDF bytes", async ({
  page,
  request,
}, testInfo) => {
  const initial = (await (
    await request.get("/api/batches")
  ).json()) as unknown[];
  await page.goto("/");
  await expect(page.locator("article")).toHaveCount(initial.length);
  await expect(
    page.getByText(
      /из исходного проекта|добавлена в этой вкладке|из прежнего проекта/i,
    ),
  ).toHaveCount(0);
  for (const original of source.passports) {
    const card = page.getByRole("article", {
      name: "Партия " + original.batchId,
      exact: true,
    });
    await expect(
      card.getByText("Бензин " + original.grade.replace(/^AI-/, "АИ-"), {
        exact: true,
      }),
    ).toBeVisible();
    const link = card.getByRole("link", { name: "Открыть паспорт качества" });
    await expect(link).toHaveAttribute("target", "_blank");
    const response = await request.get((await link.getAttribute("href"))!);
    expect(response.ok()).toBeTruthy();
    expect(
      "0x" +
        createHash("sha256")
          .update(await response.body())
          .digest("hex"),
    ).toBe(original.sha256);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: testInfo.outputPath("batch-form.png"),
    fullPage: true,
  });
});
test("new batch and PDF remain available after reload", async ({
  page,
  request,
}) => {
  const initial = (await (
    await request.get("/api/batches")
  ).json()) as unknown[];
  const number = "TEST-" + randomUUID().slice(0, 8).toUpperCase();
  await page.goto("/");
  await expect(page.locator("article")).toHaveCount(initial.length);
  await fillForm(page, number);
  await page
    .getByRole("button", { name: "Создать партию", exact: true })
    .click();
  const card = page.getByRole("article", {
    name: "Партия " + number,
    exact: true,
  });
  await expect(card).toBeVisible({ timeout: 30000 });
  await expect(page.getByRole("status")).toHaveText(
    "Партия " + number + " создана.",
  );
  const url = await card
    .getByRole("link", { name: "Открыть паспорт качества" })
    .getAttribute("href");
  const response = await request.get(url!);
  expect(await response.body()).toEqual(pdf);
  await expect(page.getByLabel("Номер партии", { exact: true })).toHaveValue(
    "",
  );
  await expect(
    page.getByLabel("Паспорт качества PDF", { exact: true }),
  ).toHaveValue("");
  await page.reload();
  await expect(
    page.getByRole("article", { name: "Партия " + number, exact: true }),
  ).toBeVisible();
  await expect(page.locator("article")).toHaveCount(initial.length + 1);
});
test("missing fields, duplicates and invalid PDF cannot create records", async ({
  page,
  request,
}) => {
  const initial = (await (
    await request.get("/api/batches")
  ).json()) as unknown[];
  await page.goto("/");
  await expect(page.locator("article")).toHaveCount(initial.length);
  await page
    .getByRole("button", { name: "Создать партию", exact: true })
    .click();
  expect(
    await page
      .getByLabel("Номер партии", { exact: true })
      .evaluate((input) => (input as HTMLInputElement).validity.valueMissing),
  ).toBeTruthy();
  await fillForm(page, source.passports[0]!.batchId);
  await page
    .getByRole("button", { name: "Создать партию", exact: true })
    .click();
  await expect(page.getByRole("alert")).toHaveText(
    "Партия с таким номером уже есть.",
  );
  await page
    .getByLabel("Номер партии", { exact: true })
    .fill("TEST-" + randomUUID().slice(0, 8).toUpperCase());
  await page.getByLabel("Паспорт качества PDF", { exact: true }).setInputFiles({
    name: "fake.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("Not a PDF"),
  });
  await page
    .getByRole("button", { name: "Создать партию", exact: true })
    .click();
  await expect(page.getByRole("alert")).toHaveText(
    "Выберите паспорт в формате PDF.",
  );
  await expect(page.locator("article")).toHaveCount(initial.length);
});
