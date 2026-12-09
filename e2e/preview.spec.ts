import { expect, test } from "@playwright/test";

const CONTROL = "/partner-stub/__control";

test.beforeEach(async ({ request }) => {
  await request.get(`${CONTROL}?reset`);
});

test("в собранном приложении прямая ссылка на слово открывается и переживает обновление", async ({
  browser,
}) => {
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto("/words/кошка?letter=к");
  await expect(page.getByRole("heading", { name: "Кошка" })).toBeVisible();

  await page.reload();

  await expect(page.getByRole("heading", { name: "Кошка" })).toBeVisible();
  await expect(page.getByText(/статья из заглушки партнёра/)).toBeVisible();
  await context.close();
});

test("в собранном приложении ссылка на результаты с условиями открывается и переживает обновление", async ({
  browser,
}) => {
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto("/words?letter=к");
  await expect(page.getByText("Слов в списке: 13")).toBeVisible();

  await page.reload();

  await expect(
    page.getByRole("combobox", { name: "Источник слов" })
  ).toHaveValue("к");
  await expect(page.getByText("Слов в списке: 13")).toBeVisible();
  await context.close();
});

test("в собранном приложении неизвестный адрес показывает сообщение, а не пустую страницу", async ({
  page,
}) => {
  await page.goto("/нет/такого/адреса");

  await expect(
    page.getByRole("heading", { name: "Такой страницы нет" })
  ).toBeVisible();
});
