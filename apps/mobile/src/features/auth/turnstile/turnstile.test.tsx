import { act, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import {
  isAllowedTurnstileNavigation,
  isAllowedTurnstilePage,
  isTrustedTurnstileMessage,
  turnstileOriginWhitelist,
} from "../model/turnstile";
import { TurnstileField } from "./TurnstileField";
import { TurnstileSlot } from "./TurnstileSlot";

type WebViewProps = {
  onMessage: (event: { nativeEvent: { data: string; url?: string } }) => void;
  originWhitelist: string[];
  children?: ReactNode;
};

let mockWebViewProps: WebViewProps | null = null;

jest.mock("react-native-webview", () => ({
  WebView: (props: WebViewProps) => {
    mockWebViewProps = props;
    return null;
  },
}));

jest.mock("@/config/env", () => ({
  env: {
    appEnv: "staging",
    webUrl: "https://app.test",
    turnstilePageUrl: undefined,
  },
}));

const success = JSON.stringify({ type: "success", token: "tok" });

describe("turnstile origin checks", () => {
  it("only trusts messages from the page origin", () => {
    const origin = "https://app.test";
    expect(
      isTrustedTurnstileMessage("https://app.test/turnstile.html", origin),
    ).toBe(true);
    expect(isTrustedTurnstileMessage("https://evil.test/x", origin)).toBe(
      false,
    );
    expect(isTrustedTurnstileMessage(undefined, origin)).toBe(false);
  });

  it("allows plain http only in the local environment", () => {
    expect(turnstileOriginWhitelist("local")).toContain("http://*");
    expect(turnstileOriginWhitelist("staging")).not.toContain("http://*");
    expect(isAllowedTurnstilePage("http://10.0.2.2:8081/t.html", "local")).toBe(
      true,
    );
    expect(isAllowedTurnstilePage("http://app.test/t.html", "production")).toBe(
      false,
    );
    expect(
      isAllowedTurnstileNavigation(
        "http://app.test/x",
        "http://app.test",
        "demo",
      ),
    ).toBe(false);
    expect(
      isAllowedTurnstileNavigation(
        "http://app.test/x",
        "http://app.test",
        "local",
      ),
    ).toBe(true);
  });
});

describe("TurnstileField (native)", () => {
  beforeEach(() => {
    mockWebViewProps = null;
  });

  it("ignores messages that don't come from the Turnstile page", async () => {
    const onToken = jest.fn();
    await render(
      <TurnstileField
        siteKey="k"
        resetSignal={0}
        onToken={onToken}
        onError={jest.fn()}
      />,
    );
    expect(mockWebViewProps?.originWhitelist).not.toContain("http://*");

    await act(async () => {
      mockWebViewProps?.onMessage({
        nativeEvent: { data: success, url: "https://evil.test/frame" },
      });
    });
    expect(onToken).not.toHaveBeenCalled();

    await act(async () => {
      mockWebViewProps?.onMessage({
        nativeEvent: {
          data: success,
          url: "https://app.test/turnstile.html?x=1",
        },
      });
    });
    expect(onToken).toHaveBeenCalledWith("tok");
  });
});

describe("TurnstileSlot", () => {
  const gate = {
    required: true,
    siteKey: null,
    token: null,
    resetSignal: 0,
    waiting: false,
    unavailable: true,
    setToken: jest.fn(),
    reset: jest.fn(),
  };

  it("shows a clear error when no site key is available", async () => {
    await render(<TurnstileSlot gate={gate} onError={jest.fn()} />);
    expect(screen.getByTestId("turnstile-unavailable")).toBeTruthy();
    expect(screen.getByText(/isn't available right now/)).toBeTruthy();
  });

  it("renders nothing when verification is not required", async () => {
    await render(
      <TurnstileSlot
        gate={{ ...gate, required: false, unavailable: false }}
        onError={jest.fn()}
      />,
    );
    expect(screen.queryByTestId("turnstile-unavailable")).toBeNull();
  });
});
