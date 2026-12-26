import type { Page } from "@playwright/test";
import { CONTROL, expect, test } from "./fixtures.ts";

const BASE = "/my-game";
const at =
  (path: string, letter?: string) =>
  (url: URL): boolean =>
    url.pathname === `${BASE}${path}` &&
    (letter === undefined || url.searchParams.get("letter") === letter);

const sections = (page: Page) =>
  page.getByRole("navigation", { name: "Разделы" });
const sourceSelect = (page: Page) =>
  page.getByRole("combobox", { name: "Источник слов" });
const dictionary = (page: Page) =>
  page.getByRole("list", { name: "Слова словаря" });

test.beforeEach(async ({ request }) => {
  await request.get(`${CONTROL}?reset`);
});

test("открыл слово из отфильтрованного списка, «Назад» — фильтр на месте, «Вперёд» — то же слово", async ({
  page,
}) => {
  await page.goto("words");
  await sourceSelect(page).selectOption("к");
  await expect(page.getByText("Слов в списке: 13")).toBeVisible();
  await expect(page).toHaveURL(at("/words", "к"));

  await dictionary(page).getByRole("link", { name: "кит" }).click();
  await expect(page.getByRole("heading", { name: "Кит" })).toBeVisible();
  await expect(page).toHaveURL(at(`/words/${encodeURIComponent("кит")}`, "к"));

  await page.goBack();

  await expect(page).toHaveURL(at("/words", "к"));
  await expect(sourceSelect(page)).toHaveValue("к");
  await expect(page.getByText("Слов в списке: 13")).toBeVisible();

  await page.goForward();

  await expect(page.getByRole("heading", { name: "Кит" })).toBeVisible();
});

test("смена фильтра не засоряет историю: один «Назад» уходит с раздела, а не к прошлой букве", async ({
  page,
}) => {
  await page.goto("./");
  await sections(page).getByRole("link", { name: "Словарь" }).click();
  await expect(page).toHaveURL(at("/words"));

  await sourceSelect(page).selectOption("к");
  await sourceSelect(page).selectOption("п");
  await sourceSelect(page).selectOption("с");
  await expect(page).toHaveURL(at("/words", "с"));

  await page.goBack();

  await expect(page).toHaveURL(at("/"));
  await expect(page.getByRole("heading", { name: "Словоловка" })).toBeVisible();
});

test("прямая ссылка на слово в чистой сессии открывает слово, после обновления — тоже", async ({
  cleanPage: page,
}) => {
  await page.goto("words/кошка?letter=к");
  await expect(page.getByRole("heading", { name: "Кошка" })).toBeVisible();
  await expect(page.getByText(/статья из заглушки партнёра/)).toBeVisible();

  await page.reload();

  await expect(page.getByRole("heading", { name: "Кошка" })).toBeVisible();
  await expect(page.getByText(/статья из заглушки партнёра/)).toBeVisible();
});

test("ссылка на результаты с условиями в чистой сессии показывает условия и данные", async ({
  cleanPage: page,
}) => {
  await page.goto("words?letter=к");

  await expect(sourceSelect(page)).toHaveValue("к");
  await expect(page.getByText("Слов в списке: 13")).toBeVisible();
  await expect(
    dictionary(page).getByRole("link", { name: "кошка" })
  ).toBeVisible();
});

test("переходы внутри приложения не перезагружают страницу и не теряют прогресс", async ({
  page,
}) => {
  await page.goto("./");
  await page.evaluate(() => {
    Reflect.set(window, "navigationMarker", "жив");
  });
  const word =
    (await page
      .getByRole("list", { name: "Слова в очереди" })
      .getByRole("listitem")
      .first()
      .textContent()) ?? "";
  await page.getByRole("textbox", { name: "Введите слово" }).fill(word);
  await page.getByRole("textbox", { name: "Введите слово" }).press("Enter");

  await sections(page).getByRole("link", { name: "Словарь" }).click();
  await expect(page.getByRole("heading", { name: "Словарь" })).toBeVisible();
  await dictionary(page).getByRole("link").first().click();
  await expect(page).toHaveURL((url) =>
    url.pathname.startsWith(`${BASE}/words/`)
  );
  await sections(page).getByRole("link", { name: "Игра" }).click();

  await expect(page.getByRole("heading", { name: "Словоловка" })).toBeVisible();
  await expect(
    page
      .getByRole("list", { name: "Статистика" })
      .getByRole("listitem")
      .filter({
        hasText: "Счёт",
      })
  ).toHaveText(`Счёт ${word.length}`);
  expect(
    await page.evaluate(() => Reflect.get(window, "navigationMarker"))
  ).toBe("жив");
});

test("в навигации видно, какой раздел открыт", async ({ page }) => {
  await page.goto("./");
  const game = sections(page).getByRole("link", { name: "Игра" });
  const words = sections(page).getByRole("link", { name: "Словарь" });
  await expect(game).toHaveAttribute("aria-current", "page");
  await expect(words).not.toHaveAttribute("aria-current", "page");

  await words.click();

  await expect(words).toHaveAttribute("aria-current", "page");
  await expect(game).not.toHaveAttribute("aria-current", "page");
});

test("ссылка открывается в новой вкладке обычными средствами браузера, исходная остаётся", async ({
  page,
  context,
}) => {
  await page.goto("words?letter=к");
  const opened = context.waitForEvent("page");

  await dictionary(page)
    .getByRole("link", { name: "кошка" })
    .click({ modifiers: ["ControlOrMeta"] });

  const next = await opened;
  await expect(next.getByRole("heading", { name: "Кошка" })).toBeVisible();
  expect(new URL(next.url()).pathname).toBe(
    `${BASE}/words/${encodeURIComponent("кошка")}`
  );
  await expect(page).toHaveURL(at("/words", "к"));
  await expect(page.getByRole("heading", { name: "Словарь" })).toBeVisible();
});

test("неизвестный адрес: понятное сообщение и путь в рабочий раздел", async ({
  page,
}) => {
  await page.goto("такой/страницы/нет");

  await expect(
    page.getByRole("heading", { name: "Такой страницы нет" })
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Куда дальше" })
    .getByRole("link", { name: "К словарю" })
    .click();
  await expect(page).toHaveURL(at("/words"));
  await expect(page.getByRole("heading", { name: "Словарь" })).toBeVisible();
});

test("ссылка на удалённое слово: сообщение и путь в рабочий раздел", async ({
  page,
}) => {
  await page.goto("words/несуществует");

  await expect(
    page.getByRole("heading", { name: "Слово не найдено" })
  ).toBeVisible();
  await expect(page.getByText(/Возможно, ссылка устарела/)).toBeVisible();
  await page
    .getByRole("navigation", { name: "Куда дальше" })
    .getByRole("link", { name: "К игре" })
    .click();
  await expect(page.getByRole("heading", { name: "Словоловка" })).toBeVisible();
});

test("временная ошибка загрузки слова: «Повторить» работает по тому же адресу", async ({
  page,
  request,
}) => {
  await request.get(`${CONTROL}?status=500`);
  await page.goto("words/кошка");
  await expect(page.getByRole("alert")).toContainText("500");
  const address = page.url();

  await request.get(`${CONTROL}?status=200`);
  await page.getByRole("button", { name: "Повторить" }).click();

  await expect(page.getByRole("heading", { name: "Кошка" })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(page.url()).toBe(address);
});

test("в сборке есть 404.html, совпадающий с index.html: на нём держатся прямые ссылки на GitHub Pages", async ({
  request,
}) => {
  const index = await request.get("./");
  const fallback = await request.get("404.html");

  expect(fallback.ok()).toBe(true);
  expect(await fallback.text()).toBe(await index.text());
});
