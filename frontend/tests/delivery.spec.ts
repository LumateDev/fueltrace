import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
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
    .selectOption(source.passports[0].grade);
  await page.getByLabel("Паспорт качества PDF", { exact: true }).setInputFiles({
    name: "passport.pdf",
    mimeType: "application/pdf",
    buffer: pdf,
  });
}

test("source batches keep their original identifiers, grades and PDF bytes", async ({
  page,
  request,
}, testInfo) => {
  await page.goto("/");
  await expect(
    page.getByText(
      /из исходного проекта|добавлена в этой вкладке|из прежнего проекта/i,
    ),
  ).toHaveCount(0);
  await expect(page.locator("article")).toHaveCount(source.passports.length);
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
    expect(response.headers()["content-type"]).toContain("application/pdf");
    expect(
      "0x" +
        createHash("sha256")
          .update(await response.body())
          .digest("hex"),
    ).toBe(original.sha256);
  }
  expect(
    await page
      .getByLabel("Марка бензина")
      .locator("option:not([disabled])")
      .allTextContents(),
  ).toEqual([
    ...new Set(
      source.passports.map((passport) => passport.grade.replace(/^AI-/, "АИ-")),
    ),
  ]);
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

test("creating a batch uses the chosen PDF and reload restores only source data", async ({
  page,
}) => {
  await page.goto("/");
  await fillForm(page, "TEST-BATCH");
  await page
    .getByRole("button", { name: "Создать партию", exact: true })
    .click();
  const card = page.getByRole("article", {
    name: "Партия TEST-BATCH",
    exact: true,
  });
  await expect(card).toBeVisible();
  await expect(
    page.getByText(
      /из исходного проекта|добавлена в этой вкладке|из прежнего проекта/i,
    ),
  ).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText(
    "Партия TEST-BATCH создана.",
  );
  const url = await card
    .getByRole("link", { name: "Открыть паспорт качества" })
    .getAttribute("href");
  const bytes = await page.evaluate(
    async (url) =>
      Array.from(new Uint8Array(await (await fetch(url!)).arrayBuffer())),
    url,
  );
  expect(Buffer.from(bytes)).toEqual(pdf);
  await expect(page.locator("article")).toHaveCount(
    source.passports.length + 1,
  );
  await expect(page.getByLabel("Номер партии", { exact: true })).toHaveValue(
    "",
  );
  await expect(
    page.getByLabel("Паспорт качества PDF", { exact: true }),
  ).toHaveValue("");
  await page.reload();
  await expect(
    page.getByText(
      /из исходного проекта|добавлена в этой вкладке|из прежнего проекта/i,
    ),
  ).toHaveCount(0);
  await expect(page.locator("article")).toHaveCount(source.passports.length);
  await expect(
    page.getByRole("article", { name: "Партия TEST-BATCH", exact: true }),
  ).toHaveCount(0);
});

test("empty fields, duplicate numbers and non-PDF files cannot create a batch", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Создать партию", exact: true })
    .click();
  await expect(
    page.getByText(
      /из исходного проекта|добавлена в этой вкладке|из прежнего проекта/i,
    ),
  ).toHaveCount(0);
  await expect(page.locator("article")).toHaveCount(source.passports.length);
  expect(
    await page
      .getByLabel("Номер партии", { exact: true })
      .evaluate((input) => (input as HTMLInputElement).validity.valueMissing),
  ).toBeTruthy();
  await fillForm(page, source.passports[0].batchId);
  await page
    .getByRole("button", { name: "Создать партию", exact: true })
    .click();
  await expect(page.getByRole("alert")).toHaveText(
    "Партия с таким номером уже есть.",
  );
  await page.getByLabel("Номер партии", { exact: true }).fill("TEST-BATCH");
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
  await expect(
    page.getByText(
      /из исходного проекта|добавлена в этой вкладке|из прежнего проекта/i,
    ),
  ).toHaveCount(0);
  await expect(page.locator("article")).toHaveCount(source.passports.length);
});
