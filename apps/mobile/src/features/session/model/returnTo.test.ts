import { parseReturnTo, returnToOrDefault } from "./returnTo";

describe("parseReturnTo", () => {
  it("accepts in-app paths", () => {
    expect(parseReturnTo("/listings/abc")).toBe("/listings/abc");
    expect(parseReturnTo(["/favorites"])).toBe("/favorites");
    expect(parseReturnTo("/admin?tab=users")).toBe("/admin?tab=users");
  });

  it.each([
    "/login",
    "/login/",
    "/login//",
    "/LOGIN",
    "/register/",
    "/login?returnTo=/x",
    "/(auth)/login",
    "/(auth)/register/",
    "/(auth)",
    "/forgot-password",
  ])("rejects the auth route %s", (value) => {
    expect(parseReturnTo(value)).toBeNull();
    expect(returnToOrDefault(value)).toBe("/listings");
  });

  it.each([
    "https://evil.test",
    "//evil.test",
    "/\\evil.test",
    "/javascript:alert(1)",
    "listings",
    "",
  ])("rejects the unsafe value %s", (value) => {
    expect(parseReturnTo(value)).toBeNull();
  });
});
