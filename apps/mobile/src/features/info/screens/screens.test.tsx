import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { openUrl } from "@/platform/linking";
import { faqs, infoDocuments } from "../model/content";
import { FaqScreen } from "./FaqScreen";
import { InfoDocumentScreen } from "./InfoDocumentScreen";

const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock("@/platform/linking", () => ({
  openUrl: jest.fn(async () => true),
}));

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function show(ui: ReactElement) {
  return render(
    <SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>,
  );
}

beforeEach(() => jest.clearAllMocks());

describe("FaqScreen", () => {
  it("expands an answer and uses the corrected contact copy", async () => {
    await show(<FaqScreen />);
    const question = faqs[2];
    expect(question?.answer).toMatch(/Message seller/);
    expect(screen.queryByText(question?.answer ?? "")).toBeNull();

    await fireEvent.press(screen.getByText(question?.question ?? ""));
    expect(screen.getByText(question?.answer ?? "")).toBeTruthy();
  });

  it("links to support and the prohibited items list", async () => {
    await show(<FaqScreen />);
    await fireEvent.press(screen.getByText("Contact support"));
    expect(openUrl).toHaveBeenCalledWith("mailto:support@marketplace.bg");
    await fireEvent.press(screen.getByText("What you can't sell"));
    expect(mockPush).toHaveBeenCalledWith("/prohibited-items");
  });
});

describe("InfoDocumentScreen", () => {
  it("renders every section of the terms", async () => {
    await show(<InfoDocumentScreen document={infoDocuments.terms} />);
    expect(infoDocuments.terms.sections).toHaveLength(13);
    expect(screen.getByText("13. Governing law and disputes")).toBeTruthy();
    expect(screen.getByText("Last updated: 9 June 2026")).toBeTruthy();
  });

  it("renders the privacy policy with ten sections", async () => {
    await show(<InfoDocumentScreen document={infoDocuments.privacy} />);
    expect(infoDocuments.privacy.sections).toHaveLength(10);
    expect(screen.getByText("10. Changes to this policy")).toBeTruthy();
  });

  it("calls out the items Apple requires on the prohibited list", async () => {
    await show(<InfoDocumentScreen document={infoDocuments.prohibitedItems} />);
    expect(screen.getByText(/Firearms and ammunition/)).toBeTruthy();
    expect(screen.getByText(/Tobacco and vapes/)).toBeTruthy();
    expect(
      screen.getByText(/Report a listing that breaks these rules/),
    ).toBeTruthy();
  });
});
