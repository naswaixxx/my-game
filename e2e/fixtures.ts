import { test as base, expect } from "@playwright/test";
import type { BrowserContext, Page } from "@playwright/test";
import { STUB_ORIGIN, STUB_PREFIX } from "../stub/partnerStub.ts";

const WIKIPEDIA_ORIGIN = "https://ru.wikipedia.org";
export const CONTROL = `${STUB_ORIGIN}${STUB_PREFIX}/__control`;

async function redirectPartnerToStub(context: BrowserContext): Promise<void> {
  await context.route(`${WIKIPEDIA_ORIGIN}/**`, async (route) => {
    const { pathname, search } = new URL(route.request().url());
    const response = await route.fetch({
      url: `${STUB_ORIGIN}${STUB_PREFIX}${pathname}${search}`,
    });
    await route.fulfill({
      response,
      headers: { ...response.headers(), "access-control-allow-origin": "*" },
    });
  });
}

interface Fixtures {
  cleanPage: Page;
}

export const test = base.extend<Fixtures>({
  context: async ({ context }, provide) => {
    await redirectPartnerToStub(context);
    await provide(context);
  },
  cleanPage: async ({ browser }, provide) => {
    const context = await browser.newContext();
    await redirectPartnerToStub(context);
    await provide(await context.newPage());
    await context.close();
  },
});

export { expect };
