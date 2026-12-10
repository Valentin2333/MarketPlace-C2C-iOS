import { cameraAccessOf } from "./camera";

describe("cameraAccessOf", () => {
  it("maps permission responses to the camera flow states", () => {
    expect(
      cameraAccessOf({ granted: true, status: "granted", canAskAgain: true }),
    ).toBe("granted");
    expect(
      cameraAccessOf({
        granted: false,
        status: "undetermined",
        canAskAgain: true,
      }),
    ).toBe("undetermined");
    expect(
      cameraAccessOf({ granted: false, status: "denied", canAskAgain: true }),
    ).toBe("denied");
    expect(
      cameraAccessOf({ granted: false, status: "denied", canAskAgain: false }),
    ).toBe("blocked");
    expect(
      cameraAccessOf({
        granted: false,
        status: "restricted",
        canAskAgain: false,
      }),
    ).toBe("restricted");
  });
});
