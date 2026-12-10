import { Platform } from "react-native";
import { shareContent } from "./share.native";

const url = "https://example.test/listings/1";

describe("shareContent", () => {
  const original = Platform.OS;
  afterEach(() => {
    Platform.OS = original;
  });

  it("passes the URL separately on iOS", () => {
    Platform.OS = "ios";
    expect(shareContent({ url, title: "Bike" })).toEqual({
      url,
      title: "Bike",
      message: "Bike",
    });
  });

  it("puts the URL in the message on Android, where url is ignored", () => {
    Platform.OS = "android";
    expect(shareContent({ url, title: "Bike" })).toEqual({
      title: "Bike",
      message: `Bike\n${url}`,
    });
    expect(shareContent({ url })).toEqual({ title: undefined, message: url });
  });
});
