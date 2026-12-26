import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import { describe, expect, test, vi } from "vitest";
import { App } from "./App.tsx";
import { Providers } from "./Providers.tsx";
import { useSettings } from "./settings/SettingsContext.tsx";
import { useGameSelector } from "./store/GameContext.tsx";
import { WORDS } from "./words.ts";

const SAVE_KEY = "word_catcher_save_v2";

const wikiReply = (titles: readonly string[]): Response =>
  new Response(
    JSON.stringify({
      batchcomplete: true,
      query: {
        prefixsearch: titles.map((title, index) => ({
          ns: 0,
          title,
          pageid: index + 1,
        })),
      },
    })
  );

const letterOf = (input: unknown): string =>
  new URL(String(input), "http://test.local").searchParams.get("pssearch") ??
  "";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function LocationProbe() {
  const { pathname, search } = useLocation();
  return (
    <p data-testid="location">{decodeURIComponent(`${pathname}${search}`)}</p>
  );
}

function BackButton() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => void navigate(-1)}>
      Назад в истории
    </button>
  );
}

function renderApp(entries: string[] = ["/"]) {
  return render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <Providers>
        <App />
      </Providers>
      <LocationProbe />
      <BackButton />
    </MemoryRouter>
  );
}

const location = (): string => screen.getByTestId("location").textContent ?? "";

const infoPage = (title: string): Response =>
  new Response(
    JSON.stringify({
      batchcomplete: true,
      query: {
        pages: [
          { ns: 0, title, extract: `Статья про ${title.toLowerCase()}.` },
        ],
      },
    })
  );

const missingPage = (title: string): Response =>
  new Response(
    JSON.stringify({
      batchcomplete: true,
      query: { pages: [{ ns: 0, title, missing: true }] },
    })
  );

const isInfoRequest = (input: unknown): boolean =>
  new URL(String(input), "http://test.local").searchParams.has("titles");

const sourceSelect = (): HTMLElement =>
  screen.getByRole("combobox", { name: "Источник слов" });

const wordInput = (): HTMLElement =>
  screen.getByRole("textbox", { name: "Введите слово" });

function queue(): string[] {
  const list = screen.getByRole("list", { name: "Слова в очереди" });
  return within(list)
    .queryAllByRole("listitem")
    .map((item) => item.textContent ?? "");
}

function foundWords(): string[] {
  const list = screen.getByRole("list", { name: "Найденные слова" });
  return within(list)
    .getAllByRole("listitem")
    .map((item) => item.textContent ?? "");
}

function stat(label: string): string {
  const list = screen.getByRole("list", { name: "Статистика" });
  const item = within(list)
    .getAllByRole("listitem")
    .find((li) => li.textContent?.startsWith(label));
  return (item?.textContent ?? "").slice(label.length).trim();
}

const sections = (): HTMLElement =>
  screen.getByRole("navigation", { name: "Разделы" });

const readSavedGame = (): Record<string, unknown> =>
  JSON.parse(window.localStorage.getItem(SAVE_KEY) ?? "{}") as Record<
    string,
    unknown
  >;

const savedGame = {
  status: "playing",
  score: 12,
  best: 30,
  typed: 3,
  misses: 1,
  items: ["исчезнувшее", "вымершее"],
  draft: "ис",
  position: 250,
  direction: -1,
};

describe("загрузка слов партнёра", () => {
  test("при выборе буквы показывается загрузка, затем найденные слова", async () => {
    const gate = deferred<Response>();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => gate.promise)
    );
    const user = userEvent.setup();
    renderApp();

    await user.selectOptions(sourceSelect(), "к");
    expect(screen.getByText("Загружаем слова…")).toBeInTheDocument();

    gate.resolve(wikiReply(["Кошка", "Корабль"]));
    expect(await screen.findByText("Найдено слов: 2")).toBeInTheDocument();
    expect(foundWords()).toEqual(["кошка", "корабль"]);
    expect(screen.queryByText("Загружаем слова…")).not.toBeInTheDocument();
  });

  test("после ошибки кнопка «Повторить» загружает слова без перезагрузки страницы", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 500 }))
      .mockResolvedValueOnce(wikiReply(["Кошка"]));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderApp();

    await user.selectOptions(sourceSelect(), "к");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Не удалось загрузить слова"
    );

    await user.click(screen.getByRole("button", { name: "Повторить" }));
    expect(await screen.findByText("Найдено слов: 1")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("сетевой сбой и неожиданный ответ не роняют игру", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(new Response(JSON.stringify({ hello: 1 })));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderApp();

    await user.selectOptions(sourceSelect(), "к");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "нет соединения"
    );
    expect(queue()).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "Повторить" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "неожиданные данные"
    );
    expect(screen.getByRole("heading", { name: "Словоловка" })).toBeVisible();
    expect(queue()).toHaveLength(2);
  });

  test("если ничего не найдено, пользователь видит об этом сообщение", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => wikiReply([]))
    );
    const user = userEvent.setup();
    renderApp();

    await user.selectOptions(sourceSelect(), "ы");
    expect(await screen.findByText(/Ничего не найдено/)).toBeInTheDocument();
    expect(queue()).toHaveLength(2);
  });

  test("быстро меняю фильтр: на экране остаются слова для последнего выбора", async () => {
    const slow = deferred<Response>();
    vi.stubGlobal(
      "fetch",
      vi.fn((input: unknown) =>
        letterOf(input) === "к"
          ? slow.promise
          : Promise.resolve(wikiReply(["Пальма", "Панда"]))
      )
    );
    const user = userEvent.setup();
    renderApp();

    await user.selectOptions(sourceSelect(), "к");
    await user.selectOptions(sourceSelect(), "п");
    expect(await screen.findByText("Найдено слов: 2")).toBeInTheDocument();

    await act(async () => {
      slow.resolve(wikiReply(["Кошка", "Корабль", "Кит"]));
      await slow.promise;
    });

    expect(sourceSelect()).toHaveValue("п");
    expect(foundWords()).toEqual(["пальма", "панда"]);
    expect(screen.getByText("Найдено слов: 2")).toBeInTheDocument();
  });

  test("при новом запуске по той же ссылке слова загружаются заново и берутся актуальные", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(wikiReply(["Кошка"]))
      .mockResolvedValueOnce(wikiReply(["Кошка", "Кит"]));
    vi.stubGlobal("fetch", fetchMock);
    const first = renderApp(["/?letter=к"]);

    expect(await screen.findByText("Найдено слов: 1")).toBeInTheDocument();
    first.unmount();

    renderApp(["/?letter=к"]);
    expect(sourceSelect()).toHaveValue("к");
    expect(await screen.findByText("Найдено слов: 2")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("выбранная буква попадает в адрес, а не в историю переходов", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => wikiReply(["Кошка"]))
    );
    const user = userEvent.setup();
    renderApp(["/", "/words"]);

    await user.selectOptions(sourceSelect(), "к");
    expect(location()).toBe("/words?letter=к");
    await user.selectOptions(sourceSelect(), "п");
    expect(location()).toBe("/words?letter=п");

    await user.click(screen.getByRole("button", { name: "Назад в истории" }));
    expect(location()).toBe("/");
  });

  test("неизвестная буква в адресе — встроенный словарь, без запросов", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderApp(["/?letter=zz"]);

    expect(sourceSelect()).toHaveValue("builtin");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("быстро к → п → к: остаются слова для последнего выбора, старый ответ игнорируется", async () => {
    const gates = [
      deferred<Response>(),
      deferred<Response>(),
      deferred<Response>(),
    ];
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => gates[calls++]?.promise)
    );
    const user = userEvent.setup();
    renderApp();

    await user.selectOptions(sourceSelect(), "к");
    await user.selectOptions(sourceSelect(), "п");
    await user.selectOptions(sourceSelect(), "к");
    expect(calls).toBe(3);

    await act(async () => {
      gates[2]?.resolve(wikiReply(["Кошка", "Кит"]));
      await gates[2]?.promise;
    });
    expect(await screen.findByText("Найдено слов: 2")).toBeInTheDocument();

    await act(async () => {
      gates[0]?.resolve(wikiReply(["Старое", "Давнее", "Прошлое"]));
      gates[1]?.resolve(wikiReply(["Пальма"]));
      await Promise.all([gates[0]?.promise, gates[1]?.promise]);
    });

    expect(sourceSelect()).toHaveValue("к");
    expect(foundWords()).toEqual(["кошка", "кит"]);
  });

  test("старый ответ, пришедший раньше нового, не показывается как готовый", async () => {
    const first = deferred<Response>();
    const second = deferred<Response>();
    const replies = [first, second];
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => replies[calls++]?.promise)
    );
    const user = userEvent.setup();
    renderApp();

    await user.selectOptions(sourceSelect(), "к");
    await user.selectOptions(sourceSelect(), "п");
    await act(async () => {
      first.resolve(wikiReply(["Кошка"]));
      await first.promise;
    });

    expect(screen.getByText("Загружаем слова…")).toBeInTheDocument();
    expect(screen.queryByText(/Найдено слов/)).not.toBeInTheDocument();
    second.resolve(wikiReply(["Пальма"]));
    expect(await screen.findByText("Найдено слов: 1")).toBeInTheDocument();
  });

  test("если партнёр молчит дольше таймаута, показывается ошибка с повтором", async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal(
        "fetch",
        vi.fn(() => new Promise<Response>(() => undefined))
      );
      renderApp(["/?letter=к"]);
      expect(screen.getByText("Загружаем слова…")).toBeInTheDocument();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_000);
      });

      expect(screen.getByRole("alert")).toHaveTextContent("не ответил вовремя");
      expect(
        screen.getByRole("button", { name: "Повторить" })
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  test("игра действительно использует загруженные слова", async () => {
    const partner = [
      "акведук",
      "бригантина",
      "волнорез",
      "гарпунщик",
      "дирижабль",
      "эскалатор",
      "фуникулёр",
      "хронометр",
      "цитадель",
      "шлюпка",
    ];
    expect(partner.some((word) => WORDS.includes(word))).toBe(false);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => wikiReply(partner))
    );
    const user = userEvent.setup();
    renderApp(["/?letter=а"]);
    expect(await screen.findByText("Найдено слов: 10")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Новая игра" }));

    expect(queue()).toHaveLength(2);
    for (const word of queue()) expect(partner).toContain(word);
  });

  test("если у партнёра всего три слова, игру всё равно можно проиграть", async () => {
    const loop: { run: FrameRequestCallback | null } = { run: null };
    vi.stubGlobal(
      "requestAnimationFrame",
      vi.fn((callback: FrameRequestCallback) => {
        loop.run = callback;
        return 1;
      })
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => wikiReply(["Кошка", "Кит", "Корабль"]))
    );
    renderApp(["/?letter=к"]);
    expect(await screen.findByText("Найдено слов: 3")).toBeInTheDocument();

    for (let second = 1; second <= 300; second++) {
      if (screen.getByRole("status").textContent?.includes("Игра окончена")) {
        break;
      }
      act(() => {
        loop.run?.(second * 1000);
      });
    }

    expect(screen.getByRole("status")).toHaveTextContent("Игра окончена");
  });
});

describe("игра", () => {
  test("слово из списка принимается: уходит из очереди и даёт очки", async () => {
    const user = userEvent.setup();
    renderApp();
    const [word = ""] = queue();

    await user.type(wordInput(), `${word}{Enter}`);

    expect(queue()).toHaveLength(1);
    expect(queue()).not.toContain(word);
    expect(stat("Счёт")).toBe(String(word.length));
    expect(stat("Очередь")).toBe("1/8");
    expect(wordInput()).toHaveValue("");
  });

  test("неправильное слово считается ошибкой и не меняет очередь", async () => {
    const user = userEvent.setup();
    renderApp();
    const before = queue();

    await user.type(wordInput(), "нетслова{Enter}");

    expect(stat("Ошибки")).toBe("1/5");
    expect(stat("Счёт")).toBe("0");
    expect(queue()).toEqual(before);
  });

  test("после пяти ошибок игра заканчивается, «Новая игра» начинает заново", async () => {
    const user = userEvent.setup();
    renderApp();

    for (let i = 0; i < 5; i++) {
      await user.type(wordInput(), "нетслова{Enter}");
    }

    expect(screen.getByRole("status")).toHaveTextContent("Игра окончена");
    expect(wordInput()).toHaveAttribute("readonly");
    expect(screen.getByRole("button", { name: "Ввести" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Новая игра" }));

    expect(screen.getByRole("status")).toHaveTextContent("Печатайте слово");
    expect(stat("Ошибки")).toBe("0/5");
    expect(queue()).toHaveLength(2);
  });

  test("прогресс прошлого запуска восстанавливается, даже если слов больше нет у партнёра", async () => {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(savedGame));
    const fetchMock = vi.fn(async () => wikiReply(["Кошка"]));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderApp(["/?letter=к"]);
    expect(await screen.findByText("Найдено слов: 1")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(queue()).toEqual(["исчезнувшее", "вымершее"]);
    expect(stat("Счёт")).toBe("12");
    expect(stat("Рекорд")).toBe("30");
    expect(wordInput()).toHaveValue("ис");

    await user.type(wordInput(), "чезнувшее{Enter}");

    expect(queue()).toEqual(["вымершее"]);
    expect(stat("Счёт")).toBe("23");
  });

  test("повреждённое сохранение игнорируется и игра начинается заново", () => {
    window.localStorage.setItem(SAVE_KEY, '{"score":"много"}');
    renderApp();

    expect(queue()).toHaveLength(2);
    expect(stat("Счёт")).toBe("0");
  });
});

describe("сохранение положения шарика", () => {
  test("при закрытии страницы точное положение и направление шарика сохраняются", () => {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(savedGame));
    renderApp();
    window.localStorage.clear();

    window.dispatchEvent(new Event("pagehide"));

    expect(readSavedGame()).toMatchObject({ position: 250, direction: -1 });
  });

  test("при сворачивании вкладки игра тоже сохраняется", () => {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(savedGame));
    renderApp();
    window.localStorage.clear();
    Object.defineProperty(document, "visibilityState", {
      value: "hidden",
      configurable: true,
    });

    document.dispatchEvent(new Event("visibilitychange"));
    Reflect.deleteProperty(document, "visibilityState");

    expect(readSavedGame()).toMatchObject({ position: 250, direction: -1 });
  });

  test("после действия игрока сохраняются очки и очередь", async () => {
    const user = userEvent.setup();
    renderApp();
    const [word = ""] = queue();

    await user.type(wordInput(), `${word}{Enter}`);

    expect(readSavedGame()).toMatchObject({
      score: word.length,
      typed: 1,
    });
  });
});

describe("настройки и общие данные", () => {
  test("тёмная тема включается кнопкой и сохраняется между запусками", async () => {
    const user = userEvent.setup();
    const first = renderApp();
    const toggle = screen.getByRole("button", { name: "Тёмная тема" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    await user.click(toggle);

    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    first.unmount();
    document.documentElement.removeAttribute("data-theme");

    renderApp();
    expect(screen.getByRole("button", { name: "Тёмная тема" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  });

  test("новый компонент получает настройки и данные игры на любой глубине без props", async () => {
    function ThemeProbe() {
      const { settings } = useSettings();
      return <p>Тема сейчас: {settings.theme}</p>;
    }
    function ScoreProbe() {
      const score = useGameSelector((state) => state.score);
      return <p>Очки в глубине: {score}</p>;
    }
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Providers>
          <App />
          <div>
            <section>
              <div>
                <ThemeProbe />
                <ScoreProbe />
              </div>
            </section>
          </div>
        </Providers>
      </MemoryRouter>
    );
    const [word = ""] = queue();
    expect(screen.getByText("Тема сейчас: light")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Тёмная тема" }));
    await user.type(wordInput(), `${word}{Enter}`);

    expect(screen.getByText("Тема сейчас: dark")).toBeInTheDocument();
    expect(
      screen.getByText(`Очки в глубине: ${word.length}`)
    ).toBeInTheDocument();
  });
});

describe("разделы и навигация", () => {
  test("в навигации два раздела, открытый отмечен", async () => {
    const user = userEvent.setup();
    renderApp();
    const game = within(sections()).getByRole("link", { name: "Игра" });
    const dictionary = within(sections()).getByRole("link", {
      name: "Словарь",
    });
    expect(game).toHaveAttribute("aria-current", "page");
    expect(dictionary).not.toHaveAttribute("aria-current");

    await user.click(dictionary);

    expect(location()).toBe("/words");
    expect(screen.getByRole("heading", { name: "Словарь" })).toBeVisible();
    expect(dictionary).toHaveAttribute("aria-current", "page");
    expect(game).not.toHaveAttribute("aria-current");
  });

  test("раздел «Игра» не считается открытым на странице слова", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => infoPage("Кошка"))
    );
    renderApp(["/words/кошка"]);

    expect(
      within(sections()).getByRole("link", { name: "Словарь" })
    ).toHaveAttribute("aria-current", "page");
    expect(
      within(sections()).getByRole("link", { name: "Игра" })
    ).not.toHaveAttribute("aria-current");
  });

  test("ссылки разделов сохраняют выбранную букву", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => wikiReply(["Кошка"]))
    );
    renderApp(["/words?letter=к"]);

    const nav = within(sections());
    expect(nav.getByRole("link", { name: "Игра" })).toHaveAttribute(
      "href",
      "/?letter=к"
    );
    expect(nav.getByRole("link", { name: "Словарь" })).toHaveAttribute(
      "href",
      "/words?letter=к"
    );
  });

  test("переход между разделами сохраняет прогресс игры", async () => {
    const user = userEvent.setup();
    renderApp();
    const [word = ""] = queue();
    await user.type(wordInput(), `${word}{Enter}`);
    await user.type(wordInput(), "нач");

    await user.click(within(sections()).getByRole("link", { name: "Словарь" }));
    await user.click(within(sections()).getByRole("link", { name: "Игра" }));

    expect(stat("Счёт")).toBe(String(word.length));
    expect(queue()).toHaveLength(1);
    expect(wordInput()).toHaveValue("нач");
  });

  test("игра идёт только в разделе «Игра»", async () => {
    let running = 0;
    vi.stubGlobal(
      "requestAnimationFrame",
      vi.fn(() => {
        running += 1;
        return running;
      })
    );
    vi.stubGlobal(
      "cancelAnimationFrame",
      vi.fn(() => {
        running -= 1;
      })
    );
    const user = userEvent.setup();
    renderApp();
    expect(running).toBe(1);

    await user.click(within(sections()).getByRole("link", { name: "Словарь" }));
    expect(running).toBe(0);

    await user.click(within(sections()).getByRole("link", { name: "Игра" }));
    expect(running).toBe(1);
  });

  test("у каждой страницы свой заголовок вкладки", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => infoPage("Цикл"))
    );
    const user = userEvent.setup();
    renderApp();
    expect(document.title).toBe("Игра — Словоловка");

    await user.click(within(sections()).getByRole("link", { name: "Словарь" }));
    expect(document.title).toBe("Словарь — Словоловка");

    await user.click(screen.getByRole("link", { name: "цикл" }));
    expect(await screen.findByRole("heading", { name: "Цикл" })).toBeVisible();
    expect(document.title).toBe("Цикл — Словоловка");
  });

  test("после перехода фокус на заголовке новой страницы", async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(within(sections()).getByRole("link", { name: "Словарь" }));

    expect(screen.getByRole("heading", { name: "Словарь" })).toHaveFocus();
  });
});

describe("словарь и страница слова", () => {
  test("словарь встроенного источника показывает все слова ссылками на страницы слов", () => {
    renderApp(["/words"]);
    const list = screen.getByRole("list", { name: "Слова словаря" });
    const links = within(list).getAllByRole("link");

    expect(links).toHaveLength(WORDS.length);
    expect(links[0]).toHaveAttribute("href", `/words/${WORDS[0]}`);
  });

  test("словарь с выбранной буквой показывает слова партнёра, ссылки сохраняют условия", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => wikiReply(["Кошка", "Кит"]))
    );
    renderApp(["/words?letter=к"]);

    expect(await screen.findByText("Слов в списке: 2")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "кит" })).toHaveAttribute(
      "href",
      "/words/кит?letter=к"
    );
  });

  test("прямая ссылка на слово показывает его описание", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => infoPage("Кошка"))
    );
    renderApp(["/words/кошка"]);

    expect(screen.getByText("Загружаем описание…")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Кошка" })).toBeVisible();
    expect(screen.getByText("Статья про кошка.")).toBeVisible();
  });

  test("слово из адреса с заглавной буквой и пробелами открывается как обычное", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => infoPage("Кошка"));
    vi.stubGlobal("fetch", fetchMock);
    renderApp(["/words/%D0%9A%D0%BE%D1%88%D0%BA%D0%B0"]);

    expect(await screen.findByRole("heading", { name: "Кошка" })).toBeVisible();
    const sent = new URL(String(fetchMock.mock.calls[0]?.[0]), "http://x");
    expect(sent.searchParams.get("titles")).toBe("кошка");
  });

  test("удалённое слово: понятное сообщение и путь в рабочие разделы", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => missingPage("Удалённое"))
    );
    const user = userEvent.setup();
    renderApp(["/words/удалённое"]);

    expect(
      await screen.findByRole("heading", { name: "Слово не найдено" })
    ).toBeVisible();
    expect(screen.getByText(/нет в словаре партнёра/)).toBeVisible();

    await user.click(screen.getByRole("link", { name: "К словарю" }));
    expect(location()).toBe("/words");
    expect(screen.getByRole("heading", { name: "Словарь" })).toBeVisible();
  });

  test("слово, которое не может быть словом, сразу «не найдено» и партнёру не отправляется", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderApp(["/words/a%20b"]);

    expect(
      screen.getByRole("heading", { name: "Слово не найдено" })
    ).toBeVisible();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("очень длинный адрес слова не раздувает страницу", () => {
    renderApp(["/words/" + "а".repeat(500)]);

    const message = screen.getByText(/нет в словаре партнёра/);
    expect(message.textContent?.length ?? 0).toBeLessThan(120);
  });

  test("временная ошибка загрузки слова: «Повторить» по тому же адресу", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(infoPage("Кошка"));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderApp(["/words/кошка"]);

    expect(await screen.findByRole("alert")).toHaveTextContent("503");
    expect(location()).toBe("/words/кошка");

    await user.click(screen.getByRole("button", { name: "Повторить" }));

    expect(await screen.findByRole("heading", { name: "Кошка" })).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(location()).toBe("/words/кошка");
  });

  test("при переходе к другому слову старое описание не показывается", async () => {
    const slow = deferred<Response>();
    vi.stubGlobal(
      "fetch",
      vi.fn((input: unknown) => {
        const title = new URL(String(input), "http://x").searchParams.get(
          "titles"
        );
        return title === "цикл"
          ? slow.promise
          : Promise.resolve(infoPage("Сайт"));
      })
    );
    const user = userEvent.setup();
    renderApp(["/words"]);

    await user.click(screen.getByRole("link", { name: "цикл" }));
    await user.click(screen.getByRole("button", { name: "Назад в истории" }));
    await user.click(screen.getByRole("link", { name: "сайт" }));
    expect(await screen.findByRole("heading", { name: "Сайт" })).toBeVisible();

    await act(async () => {
      slow.resolve(infoPage("Цикл"));
      await slow.promise;
    });

    expect(screen.getByRole("heading", { name: "Сайт" })).toBeVisible();
    expect(screen.queryByText("Статья про цикл.")).not.toBeInTheDocument();
  });
});

describe("неизвестные адреса", () => {
  test("неизвестный адрес: понятное сообщение и ссылки в оба раздела", async () => {
    const user = userEvent.setup();
    renderApp(["/nothing/here"]);

    expect(
      screen.getByRole("heading", { name: "Такой страницы нет" })
    ).toBeVisible();
    const next = within(
      screen.getByRole("navigation", { name: "Куда дальше" })
    );
    expect(next.getByRole("link", { name: "К игре" })).toBeVisible();

    await user.click(next.getByRole("link", { name: "К словарю" }));
    expect(screen.getByRole("heading", { name: "Словарь" })).toBeVisible();
  });

  test("лишний сегмент после слова — тоже неизвестный адрес", () => {
    renderApp(["/words/кошка/лишнее"]);

    expect(
      screen.getByRole("heading", { name: "Такой страницы нет" })
    ).toBeVisible();
  });
});

describe("кнопка «Назад» и условия", () => {
  test("после «Назад» из слова условия словаря сохраняются", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((input: unknown) =>
        Promise.resolve(
          isInfoRequest(input) ? infoPage("Кит") : wikiReply(["Кошка", "Кит"])
        )
      )
    );
    const user = userEvent.setup();
    renderApp(["/", "/words"]);

    await user.selectOptions(sourceSelect(), "к");
    await user.click(await screen.findByRole("link", { name: "кит" }));
    expect(location()).toBe("/words/кит?letter=к");
    expect(await screen.findByRole("heading", { name: "Кит" })).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Назад в истории" }));

    expect(location()).toBe("/words?letter=к");
    expect(sourceSelect()).toHaveValue("к");
    expect(await screen.findByText("Слов в списке: 2")).toBeInTheDocument();
  });
});
