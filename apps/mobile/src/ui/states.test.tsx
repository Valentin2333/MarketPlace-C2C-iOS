import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Alert } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { OfflineBanner } from "./Banner";
import { EmptyState } from "./EmptyState";
import { ErrorState, errorCopyFor } from "./ErrorState";
import type { ErrorDescriber } from "./errorKinds";
import { confirm } from "./overlay/dialogs";
import { overlayStore, showToast } from "./overlay/store";
import { ToastHost } from "./overlay/ToastHost";
import { type QueryLike, QueryState, resolveQueryView } from "./QueryState";
import { Text } from "./Text";

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

function query<T>(overrides: Partial<QueryLike<T>>): QueryLike<T> {
  return {
    status: "pending",
    data: undefined,
    error: null,
    fetchStatus: "fetching",
    refetch: jest.fn(),
    ...overrides,
  };
}

class FakeError extends Error {
  readonly status: number;

  constructor(status: number, message = "") {
    super(message);
    this.status = status;
  }
}

const httpError = (status: number, message = "") =>
  new FakeError(status, message);

const describeFake: ErrorDescriber = (error) => {
  if (!(error instanceof FakeError)) return { kind: "unknown" };
  if (error.status === 400 && error.message)
    return { kind: "validation", serverMessage: error.message };
  if (error.status === 404) return { kind: "not_found" };
  return { kind: error.status >= 500 ? "server" : "unknown" };
};

describe("resolveQueryView", () => {
  it("covers loading, offline, error, empty and success", () => {
    const isEmpty = (items: number[]) => items.length === 0;
    expect(resolveQueryView(query({}), false)).toBe("loading");
    expect(resolveQueryView(query({ fetchStatus: "paused" }), false)).toBe(
      "offline",
    );
    expect(
      resolveQueryView(
        query({ status: "error", error: httpError(500) }),
        false,
      ),
    ).toBe("error");
    expect(
      resolveQueryView(query({ status: "success", data: [] }), false, isEmpty),
    ).toBe("empty");
    expect(
      resolveQueryView(query({ status: "error", data: [1] }), false, isEmpty),
    ).toBe("success");
  });
});

describe("QueryState", () => {
  it("renders a spinner with Loading text while pending", async () => {
    await render(
      <QueryState query={query<string>({})}>
        {(data) => <Text>{data}</Text>}
      </QueryState>,
    );
    expect(
      screen.getByRole("progressbar", { name: "Loading…" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Loading…")).toBeOnTheScreen();
  });

  it("renders the error state with a working retry", async () => {
    const refetch = jest.fn();
    await render(
      <QueryState
        describeError={describeFake}
        query={query<string>({
          status: "error",
          error: httpError(503),
          fetchStatus: "idle",
          refetch,
        })}
      >
        {(data) => <Text>{data}</Text>}
      </QueryState>,
    );
    expect(screen.getByText("Something went wrong")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalled();
  });

  it("shows the server message from the describer", async () => {
    await render(
      <QueryState
        describeError={describeFake}
        query={query<string>({
          status: "error",
          error: httpError(400, "Title is too long."),
        })}
      >
        {(data) => <Text>{data}</Text>}
      </QueryState>,
    );
    expect(screen.getByText("Title is too long.")).toBeOnTheScreen();
  });

  it("keeps the error card with a spinner while retrying without data", async () => {
    const children = (data: string) => <Text>{data}</Text>;
    const failed = query<string>({
      status: "error",
      error: httpError(503),
      fetchStatus: "idle",
    });
    await render(
      <QueryState describeError={describeFake} query={failed}>
        {children}
      </QueryState>,
    );
    await screen.rerender(
      <QueryState
        describeError={describeFake}
        query={query<string>({ status: "pending", fetchStatus: "fetching" })}
      >
        {children}
      </QueryState>,
    );
    expect(screen.getByTestId("error-state")).toBeOnTheScreen();
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.getByRole("button", { name: "Try again" })).toBeBusy();
  });

  it("keeps data and shows an error banner with retry on a failed refetch", async () => {
    const refetch = jest.fn();
    await render(
      <QueryState
        describeError={describeFake}
        query={query<string>({
          status: "error",
          data: "stale listing",
          error: httpError(503),
          fetchStatus: "idle",
          refetch,
        })}
      >
        {(data) => <Text>{data}</Text>}
      </QueryState>,
    );
    expect(screen.getByText("stale listing")).toBeOnTheScreen();
    expect(screen.getByTestId("stale-error-banner")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalled();
  });

  it("renders the empty state with its action", async () => {
    const onPress = jest.fn();
    await render(
      <QueryState
        query={query<number[]>({ status: "success", data: [] })}
        isEmpty={(items) => items.length === 0}
        empty={{
          title: "No favorites yet",
          body: "Tap the heart on any listing to save it here.",
          action: { label: "Browse", onPress },
        }}
      >
        {() => <Text>list</Text>}
      </QueryState>,
    );
    expect(
      screen.getByRole("header", { name: "No favorites yet" }),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Browse" }));
    expect(onPress).toHaveBeenCalled();
  });

  it("keeps cached data visible with an offline banner", async () => {
    await render(
      <QueryState
        query={query<string>({
          status: "success",
          data: "cached",
          fetchStatus: "paused",
        })}
      >
        {(data) => <Text>{data}</Text>}
      </QueryState>,
    );
    expect(screen.getByText("cached")).toBeOnTheScreen();
    expect(screen.getByTestId("offline-banner")).toBeOnTheScreen();
  });

  it("shows the offline state when nothing is cached", async () => {
    await render(
      <QueryState query={query<string>({ fetchStatus: "paused" })}>
        {(data) => <Text>{data}</Text>}
      </QueryState>,
    );
    expect(screen.getByText("You're offline")).toBeOnTheScreen();
  });
});

describe("ErrorState", () => {
  it("hides retry for not-found errors", async () => {
    await render(<ErrorState kind="not_found" onRetry={jest.fn()} />);
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("prefers the given message over the kind copy", async () => {
    await render(<ErrorState kind="validation" message="Title is too long." />);
    expect(screen.getByText("Title is too long.")).toBeOnTheScreen();
  });

  it("supports copy overrides per kind", () => {
    expect(
      errorCopyFor("not_found", { not_found: { title: "Listing gone" } }).title,
    ).toBe("Listing gone");
  });
});

describe("EmptyState and OfflineBanner", () => {
  it("renders an empty-state heading", async () => {
    await render(<EmptyState title="No listings yet" />);
    expect(
      screen.getByRole("header", { name: "No listings yet" }),
    ).toBeOnTheScreen();
  });

  it("announces the offline banner as an alert", async () => {
    await render(<OfflineBanner />);
    expect(screen.getByRole("alert")).toBeOnTheScreen();
    expect(
      screen.getByText("You're offline. Showing what was loaded before."),
    ).toBeOnTheScreen();
  });
});

function renderToastHost() {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ToastHost />
    </SafeAreaProvider>,
  );
}

describe("Toasts and confirm", () => {
  afterEach(async () => {
    await act(async () => overlayStore.reset());
  });

  it("shows a toast with an action and removes it when tapped", async () => {
    const onUndo = jest.fn();
    await renderToastHost();
    await act(async () => {
      showToast({
        message: "Removed from favorites.",
        action: { label: "Undo", onPress: onUndo },
      });
    });
    expect(screen.getByText("Removed from favorites.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Undo" }));
    expect(onUndo).toHaveBeenCalled();
    expect(screen.queryByText("Removed from favorites.")).toBeNull();
  });

  it("shows no close button and hides the toast after five seconds", async () => {
    jest.useFakeTimers();
    try {
      const onUndo = jest.fn();
      await renderToastHost();
      await act(async () => {
        showToast({
          message: "Listing hidden.",
          action: { label: "Undo", onPress: onUndo },
        });
      });
      expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();
      await act(async () => {
        jest.advanceTimersByTime(4900);
      });
      expect(screen.getByText("Listing hidden.")).toBeOnTheScreen();
      await act(async () => {
        jest.advanceTimersByTime(200);
      });
      expect(screen.queryByText("Listing hidden.")).toBeNull();
      expect(onUndo).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it("resolves confirm through the native alert", async () => {
    const alert = jest
      .spyOn(Alert, "alert")
      .mockImplementation((_title, _message, buttons) => {
        buttons?.[1]?.onPress?.();
      });
    await expect(
      confirm({ title: "Delete this listing?", destructive: true }),
    ).resolves.toBe(true);
    expect(alert).toHaveBeenCalledWith(
      "Delete this listing?",
      undefined,
      expect.any(Array),
      expect.any(Object),
    );
    alert.mockRestore();
  });
});
