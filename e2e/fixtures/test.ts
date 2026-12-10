import {
  type APIRequestContext,
  test as base,
  request as playwrightRequest,
} from "@playwright/test";
import {
  type AxeCheckOptions,
  expectNoSeriousA11yViolations,
} from "../helpers/axe.ts";
import {
  type AppTarget,
  installSession,
  loginViaApi,
  type Session,
} from "../helpers/session.ts";
import { readStack, type StackInfo } from "../stack/env.ts";
import { type SeedUserKey, users } from "./data.ts";

export interface TestOptions {
  app: AppTarget;
}

export interface TestFixtures {
  loginAs: (user: SeedUserKey) => Promise<Session>;
  checkA11y: (options?: AxeCheckOptions) => Promise<void>;
}

export interface WorkerFixtures {
  stack: StackInfo;
  api: APIRequestContext;
}

export const test = base.extend<TestOptions & TestFixtures, WorkerFixtures>({
  app: ["mobile", { option: true }],

  stack: [
    async ({}, use) => {
      await use(readStack());
    },
    { scope: "worker" },
  ],

  api: [
    async ({ stack }, use) => {
      const context = await playwrightRequest.newContext({
        baseURL: stack.apiUrl,
      });
      await use(context);
      await context.dispose();
    },
    { scope: "worker" },
  ],

  baseURL: async ({ app, stack }, use) => {
    await use(app === "web" ? stack.webUrl : stack.mobileUrl);
  },

  loginAs: async ({ api, app, context }, use) => {
    await use(async (key) => {
      const session = await loginViaApi(api, users[key]);
      await installSession(context, app, session);
      return session;
    });
  },

  checkA11y: async ({ page }, use, testInfo) => {
    await use((options) =>
      expectNoSeriousA11yViolations(page, testInfo, options),
    );
  },
});

export { expect } from "@playwright/test";
