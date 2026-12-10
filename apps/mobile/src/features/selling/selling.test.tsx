import { ApiClientProvider, queryKeys } from "@marketplace/api-client/query";
import { onlineManager, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type { ReactNode } from "react";
import { AppDataContext } from "@/data/context";
import { createTestAppData, type TestAppData, testUser } from "@/data/testing";
import { keyValueStorage } from "@/platform/storage";
import { Button } from "@/ui";
import { ListingFormFields } from "./components/ListingFormFields";
import { CAMERA_PRIMER_KEY, LAUNCH_ID, orphanStore } from "./hooks/stores";
import { useListingEditor } from "./hooks/useListingEditor";
import { sellCopy } from "./model/copy";
import { buildDraft, draftKey } from "./model/draft";
import { emptyListingForm, type ListingFormDraft } from "./model/listingForm";
import { ORPHAN_OWNER_KEY, orphanKey } from "./model/orphans";
import { existingPhotos } from "./model/photos";
import { CreateListingScreen } from "./screens/CreateListingScreen";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_USER_ID = "33333333-3333-4333-8333-333333333333";
const NEW_ID = "22222222-2222-4222-8222-222222222222";
const EDIT_ID = "44444444-4444-4444-8444-444444444444";
const UPLOADED = "https://cdn.test/u1.jpg";
const ORIGINAL = "https://cdn.test/original.jpg";

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
};

const mockSession = {
  userId: "11111111-1111-4111-8111-111111111111",
};

jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  usePathname: () => "/sell/new",
  useFocusEffect: jest.fn(),
  Stack: { Screen: () => null },
}));

jest.mock("@/features/session", () => ({
  useSession: () => ({
    status: "signedIn",
    user: {
      id: mockSession.userId,
      role: "user",
      name: "Ana",
      avatarUrl: null,
      city: "Sofia",
    },
    isAdmin: false,
  }),
  useRequireAuth: () => jest.fn(async () => true),
}));

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

const mockCameraPermission = {
  current: { granted: false, status: "undetermined", canAskAgain: true },
};

jest.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [
      {
        uri: "file:///picked/IMG_0001.HEIC",
        width: 4032,
        height: 3024,
        mimeType: "image/heic",
        fileSize: 40 * 1024 * 1024,
        fileName: "IMG_0001.HEIC",
      },
      {
        uri: "file:///picked/notes.pdf",
        width: 0,
        height: 0,
        mimeType: "application/pdf",
        fileSize: 1000,
      },
    ],
  })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true, assets: null })),
  getCameraPermissionsAsync: jest.fn(async () => mockCameraPermission.current),
  requestCameraPermissionsAsync: jest.fn(async () => ({
    granted: true,
    status: "granted",
    canAskAgain: true,
  })),
}));

const mockResize = jest.fn();
const mockSave = jest.fn(async () => ({
  uri: "file:///prepared/photo.jpg",
  width: 1280,
  height: 960,
}));

jest.mock("expo-image-manipulator", () => {
  const context = {
    resize: (size: unknown) => {
      mockResize(size);
      return context;
    },
    renderAsync: async () => ({ saveAsync: mockSave }),
  };
  return {
    ImageManipulator: { manipulate: jest.fn(() => context) },
    SaveFormat: { JPEG: "jpeg", PNG: "png", WEBP: "webp" },
  };
});

const reactNative =
  jest.requireActual<typeof import("react-native")>("react-native");

const imagePicker =
  jest.requireMock<typeof import("expo-image-picker")>("expo-image-picker");

const baseRoutes = {
  "POST /auth/refresh": {
    status: 200,
    body: { accessToken: "access-1", refreshToken: "refresh-2" },
  },
  "GET /auth/me": { status: 200, body: { user: testUser } },
  "GET /categories": {
    status: 200,
    body: {
      categories: [
        { id: 1, name: "Electronics", slug: "electronics" },
        { id: 2, name: "Furniture", slug: "furniture" },
      ],
    },
  },
  "GET /listings/cities": {
    status: 200,
    body: { cities: ["Sofia", "Sozopol", "Varna"] },
  },
  "POST /uploads": { status: 201, body: { url: UPLOADED } },
  "POST /listings": { status: 201, body: { id: NEW_ID } },
};

type Routes = NonNullable<
  NonNullable<Parameters<typeof createTestAppData>[0]>["routes"]
>;

let app: TestAppData;

function setup(routes: Record<string, unknown> = {}) {
  app = createTestAppData({
    routes: { ...baseRoutes, ...routes } as Routes,
    refreshToken: "refresh-1",
  });
}

function Providers({ children }: { children: ReactNode }) {
  return (
    <AppDataContext value={app.data}>
      <QueryClientProvider client={app.data.queryClient}>
        <ApiClientProvider client={app.data.api}>{children}</ApiClientProvider>
      </QueryClientProvider>
    </AppDataContext>
  );
}

const filledForm: ListingFormDraft = {
  title: "Desk lamp",
  categoryId: 1,
  price: "12.5",
  city: "Sofia",
  description: "A warm desk lamp with a fabric shade.",
};

function Editor({
  onDone,
  mode = "create",
}: {
  onDone: (id: string) => void;
  mode?: "create" | "edit";
}) {
  const editor = useListingEditor(
    mode === "create"
      ? {
          mode,
          userId: USER_ID,
          initialValues: emptyListingForm("Sofia"),
          initialPhotos: () => [],
          defaultCity: "Sofia",
          autosave: true,
          onDone,
        }
      : {
          mode,
          userId: USER_ID,
          listingId: EDIT_ID,
          initialValues: filledForm,
          initialPhotos: () =>
            existingPhotos([{ url: ORIGINAL, position: 0 }], () => "orig"),
          originalUrls: [ORIGINAL],
          onDone,
        },
  );
  return (
    <>
      <ListingFormFields editor={editor} mode={mode} />
      <Button label="Publish" onPress={editor.submit} />
      <Button
        label="Close"
        onPress={() => {
          editor.requestClose();
        }}
      />
    </>
  );
}

async function renderEditor(onDone = jest.fn(), mode?: "create" | "edit") {
  await render(
    <Providers>
      <Editor onDone={onDone} mode={mode} />
    </Providers>,
  );
  return onDone;
}

async function fillValidForm() {
  await fireEvent.changeText(screen.getByLabelText("Title"), "Desk lamp");
  await fireEvent.press(screen.getByTestId("field-categoryId"));
  await fireEvent.press(await screen.findByText("Electronics"));
  await fireEvent.changeText(screen.getByLabelText("Price (€)"), "12,50");
  await fireEvent.changeText(
    screen.getByLabelText("Description"),
    "A warm desk lamp with a fabric shade.",
  );
}

async function addPhoto() {
  await fireEvent.press(screen.getByTestId("add-photos"));
  expect(await screen.findByText("1/5", { exact: true })).toBeOnTheScreen();
}

const publish = () =>
  fireEvent.press(screen.getByRole("button", { name: "Publish" }));

const countCalls = (key: string) =>
  app.fetch.calls.filter((call) => call === key).length;

let sheetChoices: string[] = [];
let sheets: { message?: string; options: string[] }[] = [];

beforeEach(async () => {
  jest.clearAllMocks();
  mockSession.userId = USER_ID;
  mockCameraPermission.current = {
    granted: false,
    status: "undetermined",
    canAskAgain: true,
  };
  sheetChoices = [];
  sheets = [];
  for (const userId of [USER_ID, OTHER_USER_ID]) {
    await keyValueStorage.removeItem(draftKey(userId));
    await keyValueStorage.removeItem(orphanKey(userId));
  }
  await keyValueStorage.removeItem(ORPHAN_OWNER_KEY);
  await keyValueStorage.removeItem(CAMERA_PRIMER_KEY);
  jest
    .spyOn(reactNative.ActionSheetIOS, "showActionSheetWithOptions")
    .mockImplementation((options, callback) => {
      sheets.push({
        message: options.message ?? undefined,
        options: options.options,
      });
      const choice = sheetChoices.shift() ?? "Choose from library";
      callback(options.options.indexOf(choice));
    });
  jest
    .spyOn(reactNative.Alert, "alert")
    .mockImplementation((_t, _m, buttons) => {
      buttons?.find((button) => button.text === sellCopy.discard)?.onPress?.();
    });
});

afterEach(() => {
  onlineManager.setOnline(true);
  app?.data.queryClient.clear();
});

describe("listing form validation", () => {
  it("shows the shared schema messages inline and sends nothing", async () => {
    setup();
    const onDone = await renderEditor();
    await fireEvent.changeText(screen.getByLabelText("City"), "");
    await publish();

    expect(await screen.findByText("Title is required")).toBeOnTheScreen();
    expect(screen.getByText("Please choose a category")).toBeOnTheScreen();
    expect(screen.getByText("Price is required")).toBeOnTheScreen();
    expect(screen.getByText("City is required")).toBeOnTheScreen();
    expect(screen.getByText("Description is required")).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText("Title"), "ab");
    await fireEvent.changeText(screen.getByLabelText("Price (€)"), "0");
    await fireEvent.changeText(screen.getByLabelText("Description"), "short");
    expect(
      await screen.findByText("Title must be at least 3 characters"),
    ).toBeOnTheScreen();
    expect(screen.getByText("Price must be greater than 0")).toBeOnTheScreen();
    expect(
      screen.getByText("Description must be at least 20 characters"),
    ).toBeOnTheScreen();
    expect(app.fetch.calls).not.toContain("POST /listings");
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe("publishing", () => {
  it("converts and uploads photos first, then creates one listing", async () => {
    setup();
    const create = jest.spyOn(app.data.api.listings, "create");
    const onDone = await renderEditor();

    await addPhoto();
    expect(mockSave).toHaveBeenCalledWith({ format: "jpeg", compress: 0.72 });
    expect(mockResize).toHaveBeenCalledWith({ width: 1280, height: 960 });

    await fillValidForm();
    await publish();

    await waitFor(() => expect(onDone).toHaveBeenCalledWith(NEW_ID));
    const uploadAt = app.fetch.calls.indexOf("POST /uploads");
    const createAt = app.fetch.calls.indexOf("POST /listings");
    expect(uploadAt).toBeGreaterThan(-1);
    expect(createAt).toBeGreaterThan(uploadAt);
    expect(create).toHaveBeenCalledWith({
      title: "Desk lamp",
      description: "A warm desk lamp with a fabric shade.",
      price: 12.5,
      city: "Sofia",
      categoryId: 1,
      images: [{ url: UPLOADED, position: 0 }],
    });
    expect(await keyValueStorage.getItem(draftKey(USER_ID))).toBeNull();
    expect(await orphanStore.list(USER_ID)).toEqual([]);
  });

  it("shows a content-filter rejection on the reported field", async () => {
    setup({
      "POST /listings": {
        status: 400,
        body: {
          error:
            "This listing mentions an item that isn't allowed on MarketPlace.",
          code: "CONTENT_REJECTED",
          field: "description",
        },
      },
    });
    const onDone = await renderEditor();
    await fillValidForm();
    await publish();

    expect(
      await screen.findByText(
        "This listing mentions an item that isn't allowed on MarketPlace.",
      ),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("Description")).toHaveProp(
      "accessibilityHint",
      "This listing mentions an item that isn't allowed on MarketPlace.",
    );
    expect(onDone).not.toHaveBeenCalled();
  });

  it("marks a failed upload for retry and creates nothing", async () => {
    setup({ "POST /uploads": { status: 503, body: { error: "down" } } });
    const onDone = await renderEditor();
    await addPhoto();
    await fillValidForm();
    await publish();

    expect(
      await screen.findByText(
        "Couldn't publish. Your photos are saved. Try again.",
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Retry upload 1" }),
    ).toBeOnTheScreen();
    expect(app.fetch.calls).not.toContain("POST /listings");
    expect(onDone).not.toHaveBeenCalled();
  });

  it("rejects a photo whose compressed output is over 15 MB", async () => {
    setup();
    const realFetch = globalThis.fetch;
    globalThis.fetch = jest.fn(async () => ({
      blob: async () => ({ size: 15 * 1024 * 1024 + 1 }),
    })) as unknown as typeof fetch;
    try {
      await renderEditor();
      await addPhoto();
      await fillValidForm();
      await publish();
      expect(
        (await screen.findAllByText("Each image must be smaller than 15 MB."))
          .length,
      ).toBeGreaterThan(0);
      expect(app.fetch.calls).not.toContain("POST /uploads");
      expect(app.fetch.calls).not.toContain("POST /listings");
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});

describe("ambiguous results", () => {
  const recovered = {
    id: NEW_ID,
    title: "Renamed after the fact",
    price: 99,
    city: "Sofia",
    created_at: new Date().toISOString(),
    images: [{ url: UPLOADED, position: 0 }],
  };

  it("recovers a create that went through and refreshes the lists", async () => {
    setup({
      "POST /listings": () => Promise.reject(new TypeError("Network failed")),
      "GET /listings": {
        status: 200,
        body: { listings: [recovered], total: 1 },
      },
    });
    const invalidate = jest.spyOn(app.data.queryClient, "invalidateQueries");
    const onDone = await renderEditor();
    await addPhoto();
    await fillValidForm();
    await publish();
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(NEW_ID));
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.listings.byUsers(),
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.listings.feeds(),
    });
  });

  it("never posts again while the duplicate check can't run", async () => {
    let listWorks = false;
    setup({
      "POST /listings": () => Promise.reject(new TypeError("Network failed")),
      "GET /listings": () =>
        listWorks
          ? { status: 200, body: { listings: [recovered], total: 1 } }
          : { status: 500, body: { error: "down" } },
    });
    const onDone = await renderEditor();
    await addPhoto();
    await fillValidForm();
    await publish();
    expect(
      await screen.findByText(sellCopy.publishUnconfirmed),
    ).toBeOnTheScreen();
    const posts = countCalls("POST /listings");
    expect(posts).toBeGreaterThan(0);

    await publish();
    await waitFor(() =>
      expect(screen.getByText(sellCopy.publishUnconfirmed)).toBeOnTheScreen(),
    );
    expect(countCalls("POST /listings")).toBe(posts);

    listWorks = true;
    await publish();
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(NEW_ID));
    expect(countCalls("POST /listings")).toBe(posts);
  });

  it("keeps a photo the server took when an edit blips and is discarded", async () => {
    setup({
      [`PUT /listings/${EDIT_ID}`]: () =>
        Promise.reject(new TypeError("Network failed")),
      [`GET /listings/${EDIT_ID}`]: {
        status: 200,
        body: {
          listing: {
            id: EDIT_ID,
            title: "Desk lamp",
            description: "A warm desk lamp with a fabric shade.",
            price: 12.5,
            city: "Sofia",
            created_at: new Date().toISOString(),
            categoryId: 1,
            category: { name: "Electronics" },
            seller: { id: USER_ID, name: "Ana", avatarUrl: null },
            images: [
              {
                id: "55555555-5555-4555-8555-555555555555",
                url: ORIGINAL,
                position: 0,
              },
              {
                id: "66666666-6666-4666-8666-666666666666",
                url: UPLOADED,
                position: 1,
              },
            ],
          },
        },
      },
      "DELETE /uploads": { status: 204 },
    });
    await renderEditor(jest.fn(), "edit");
    await fireEvent.press(screen.getByTestId("add-photos"));
    expect(await screen.findByText("2/5", { exact: true })).toBeOnTheScreen();
    await publish();
    expect(await screen.findByText(sellCopy.saveFailed)).toBeOnTheScreen();
    expect(await orphanStore.list(USER_ID)).toEqual([
      { url: UPLOADED, sessionId: LAUNCH_ID, userId: USER_ID },
    ]);

    await act(async () => {
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
    });
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));

    await waitFor(() =>
      expect(app.fetch.calls).toContain(`GET /listings/${EDIT_ID}`),
    );
    await waitFor(async () =>
      expect(await orphanStore.list(USER_ID)).toEqual([]),
    );
    expect(app.fetch.calls).not.toContain("DELETE /uploads");
  });
});

describe("draft", () => {
  it("autosaves while typing", async () => {
    setup();
    await renderEditor();
    await fireEvent.changeText(screen.getByLabelText("Title"), "Desk lamp");
    await waitFor(async () => {
      const raw = await keyValueStorage.getItem(draftKey(USER_ID));
      expect(raw && JSON.parse(raw).values.title).toBe("Desk lamp");
    });
  });

  function saveDraft(userId: string, title: string) {
    return keyValueStorage.setItem(
      draftKey(userId),
      JSON.stringify(
        buildDraft(
          {
            title,
            categoryId: 2,
            price: "30",
            city: "Varna",
            description: "Saved before the app was closed.",
          },
          [],
        ),
      ),
    );
  }

  it("restores a saved draft when the form opens again", async () => {
    setup();
    await saveDraft(USER_ID, "Restored lamp");
    await render(
      <Providers>
        <CreateListingScreen />
      </Providers>,
    );
    expect(await screen.findByDisplayValue("Restored lamp")).toBeOnTheScreen();
    expect(screen.getByDisplayValue("30")).toBeOnTheScreen();
    expect(screen.getByDisplayValue("Varna")).toBeOnTheScreen();
    expect(await screen.findByText("Furniture")).toBeOnTheScreen();
  });

  it("never shows or saves one account's draft for another", async () => {
    setup();
    await saveDraft(USER_ID, "Ana's lamp");
    const view = await render(
      <Providers>
        <CreateListingScreen />
      </Providers>,
    );
    expect(await screen.findByDisplayValue("Ana's lamp")).toBeOnTheScreen();

    mockSession.userId = OTHER_USER_ID;
    await view.rerender(
      <Providers>
        <CreateListingScreen />
      </Providers>,
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Title")).toHaveProp("value", ""),
    );
    expect(screen.queryByDisplayValue("Ana's lamp")).toBeNull();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500));
    });
    expect(await keyValueStorage.getItem(draftKey(OTHER_USER_ID))).toBeNull();
    const kept = await keyValueStorage.getItem(draftKey(USER_ID));
    expect(kept && JSON.parse(kept).values.title).toBe("Ana's lamp");
  });
});

describe("photo source", () => {
  it("returns to the action sheet after Not now on the camera primer", async () => {
    setup();
    sheetChoices = ["Take photo", "Cancel"];
    await renderEditor();
    await fireEvent.press(screen.getByTestId("add-photos"));
    const notNow = await screen.findAllByRole("button", {
      name: sellCopy.notNow,
    });
    const bodyButton = notNow[notNow.length - 1];
    if (bodyButton) await fireEvent.press(bodyButton);
    await waitFor(() => expect(sheets).toHaveLength(2));
    expect(sheets[1]?.options).toContain(sellCopy.takePhoto);
    expect(imagePicker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
  });

  it("explains a missing camera without a Settings button, then hides Take photo", async () => {
    setup();
    mockCameraPermission.current = {
      granted: true,
      status: "granted",
      canAskAgain: true,
    };
    jest
      .mocked(imagePicker.launchCameraAsync)
      .mockRejectedValueOnce(new Error("Camera not available on simulator"));
    sheetChoices = ["Take photo", "OK"];
    await renderEditor();
    await fireEvent.press(screen.getByTestId("add-photos"));
    await waitFor(() => expect(sheets).toHaveLength(2));
    expect(sheets[1]?.message).toBe(sellCopy.cameraRestricted);
    expect(sheets[1]?.options).not.toContain(sellCopy.openSettings);

    await fireEvent.press(screen.getByTestId("add-photos"));
    expect(await screen.findByText("1/5", { exact: true })).toBeOnTheScreen();
    expect(sheets).toHaveLength(2);
  });
});
