import type * as SentryModule from "@sentry/react-native";

jest.mock("@sentry/react-native", () => ({
  init: jest.fn(),
  captureException: jest.fn(),
  addBreadcrumb: jest.fn(),
  setUser: jest.fn(),
  wrap: jest.fn((component: unknown) => component),
}));

type Loaded = {
  monitoring: typeof import("./index");
  sentry: jest.Mocked<typeof SentryModule>;
};

function loadMonitoring(): Loaded {
  let loaded: Loaded | undefined;
  jest.isolateModules(() => {
    loaded = {
      monitoring: jest.requireActual("./index"),
      sentry: jest.mocked(jest.requireMock("@sentry/react-native")),
    };
  });
  if (loaded === undefined) throw new Error("monitoring did not load");
  return loaded;
}

const production = {
  dsn: "https://public@o0.ingest.sentry.io/1",
  environment: "production",
  isDev: false,
};

describe("monitoring", () => {
  beforeEach(() => jest.clearAllMocks());

  it("stays disabled without a DSN", () => {
    const { monitoring, sentry } = loadMonitoring();

    expect(monitoring.initMonitoring({ ...production, dsn: undefined })).toBe(
      false,
    );
    monitoring.captureError(new Error("boom"));
    monitoring.addBreadcrumb({ category: "nav", message: "BRW-01" });

    expect(sentry.init).not.toHaveBeenCalled();
    expect(sentry.captureException).not.toHaveBeenCalled();
    expect(sentry.addBreadcrumb).not.toHaveBeenCalled();
  });

  it("stays disabled in development builds", () => {
    const { monitoring, sentry } = loadMonitoring();

    expect(monitoring.initMonitoring({ ...production, isDev: true })).toBe(
      false,
    );
    expect(sentry.init).not.toHaveBeenCalled();
  });

  it("initialises once with PII off and scrubbing hooks", () => {
    const { monitoring, sentry } = loadMonitoring();

    expect(monitoring.initMonitoring(production)).toBe(true);
    expect(monitoring.initMonitoring(production)).toBe(true);

    expect(sentry.init).toHaveBeenCalledTimes(1);
    const options = sentry.init.mock.calls[0]?.[0];
    expect(options).toMatchObject({
      dsn: production.dsn,
      environment: "production",
      sendDefaultPii: false,
    });
    const breadcrumb = options?.beforeBreadcrumb?.(
      { category: "fetch", data: { url: "/auth/reset?token=abc" } },
      undefined,
    );
    expect(breadcrumb).toEqual({
      category: "fetch",
      data: { url: "/auth/reset?token=[Filtered]" },
    });
  });

  it("forwards errors and breadcrumbs once enabled, scrubbing context", () => {
    const { monitoring, sentry } = loadMonitoring();
    monitoring.initMonitoring(production);
    const error = new Error("boom");

    monitoring.captureError(error, {
      email: "ana@example.com",
      accessToken: "a",
    });
    monitoring.addBreadcrumb({ category: "nav", message: "BRW-01" });

    expect(sentry.captureException).toHaveBeenCalledWith(error, {
      extra: { email: "[Filtered]", accessToken: "[Filtered]" },
    });
    expect(sentry.addBreadcrumb).toHaveBeenCalledWith({
      category: "nav",
      message: "BRW-01",
    });
  });

  it("never identifies the user", () => {
    const { monitoring, sentry } = loadMonitoring();
    monitoring.initMonitoring(production);
    monitoring.captureError(new Error("boom"));

    expect(Object.keys(monitoring)).not.toContain("setUser");
    expect(sentry.setUser).not.toHaveBeenCalled();
  });
});
