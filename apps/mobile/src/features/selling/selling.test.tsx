import { ApiClientProvider } from "@marketplace/api-client/query";
import { QueryClientProvider } from "@tanstack/react-query";
import {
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
import { useListingEditor } from "./hooks/useListingEditor";
import { buildDraft, draftKey, ORPHAN_KEY } from "./model/draft";
import { emptyListingForm } from "./model/listingForm";
import { CreateListingScreen } from "./screens/CreateListingScreen";

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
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
      id: "11111111-1111-4111-8111-111111111111",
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

jest.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [
      {
        uri: "file:///picked/IMG_0001.HEIC",
        width: 4032,
        height: 3024,
        mimeType: "image/heic",
        fileSize: 2 * 1024 * 1024,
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
  getCameraPermissionsAsync: jest.fn(async () => ({
    granted: false,
    status: "undetermined",
    canAskAgain: true,
  })),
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

const USER_ID = "11111111-1111-4111-8111-111111111111";
const NEW_ID = "22222222-2222-4222-8222-222222222222";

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
  "POST /uploads": { status: 201, body: { url: "https://cdn.test/u1.jpg" } },
  "POST /listings": { status: 201, body: { id: NEW_ID } },
};

let app: TestAppData;

function setup(routes: Record<string, unknown> = {}) {
  app = createTestAppData({
    routes: { ...baseRoutes, ...routes } as NonNullable<
      Parameters<typeof createTestAppData>[0]
    >["routes"],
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

function Editor({ onDone }: { onDone: (id: string) => void }) {
  const editor = useListingEditor({
    mode: "create",
    userId: USER_ID,
    initialValues: emptyListingForm("Sofia"),
    initialPhotos: () => [],
    defaultCity: "Sofia",
    autosave: true,
    onDone,
  });
  return (
    <>
      <ListingFormFields editor={editor} mode="create" />
      <Button label="Publish" onPress={editor.submit} />
    </>
  );
}

async function renderEditor(onDone = jest.fn()) {
  await render(
    <Providers>
      <Editor onDone={onDone} />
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

beforeEach(async () => {
  jest.clearAllMocks();
  await keyValueStorage.removeItem(draftKey(USER_ID));
  await keyValueStorage.removeItem(ORPHAN_KEY);
  jest
    .spyOn(
      jest.requireActual<typeof import("react-native")>("react-native")
        .ActionSheetIOS,
      "showActionSheetWithOptions",
    )
    .mockImplementation((options, callback) => {
      const index = options.options.indexOf("Choose from library");
      callback(index);
    });
});

afterEach(() => app?.data.queryClient.clear());

describe("listing form validation", () => {
  it("shows the shared schema messages inline and sends nothing", async () => {
    setup();
    const onDone = await renderEditor();
    await fireEvent.changeText(screen.getByLabelText("City"), "");
    await fireEvent.press(screen.getByRole("button", { name: "Publish" }));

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

    await fireEvent.press(screen.getByTestId("add-photos"));
    await waitFor(() =>
      expect(mockSave).toHaveBeenCalledWith({ format: "jpeg", compress: 0.72 }),
    );
    expect(mockResize).toHaveBeenCalledWith({ width: 1280, height: 960 });
    expect(await screen.findByText("1/5")).toBeOnTheScreen();

    await fillValidForm();
    await fireEvent.press(screen.getByRole("button", { name: "Publish" }));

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
      images: [{ url: "https://cdn.test/u1.jpg", position: 0 }],
    });
    expect(await keyValueStorage.getItem(draftKey(USER_ID))).toBeNull();
    expect(await keyValueStorage.getItem(ORPHAN_KEY)).toBeNull();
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
    await fireEvent.press(screen.getByRole("button", { name: "Publish" }));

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
    await fireEvent.press(screen.getByTestId("add-photos"));
    await waitFor(() => expect(mockSave).toHaveBeenCalled());
    await fillValidForm();
    await fireEvent.press(screen.getByRole("button", { name: "Publish" }));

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

  it("treats an ambiguous failure as success when the listing exists", async () => {
    setup({
      "POST /listings": () => Promise.reject(new TypeError("Network failed")),
      "GET /listings": {
        status: 200,
        body: {
          listings: [
            {
              id: NEW_ID,
              title: "Desk lamp",
              price: 12.5,
              city: "Sofia",
              created_at: new Date().toISOString(),
              images: [],
            },
          ],
          total: 1,
        },
      },
    });
    const onDone = await renderEditor();
    await fillValidForm();
    await fireEvent.press(screen.getByRole("button", { name: "Publish" }));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(NEW_ID));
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

  it("restores a saved draft when the form opens again", async () => {
    setup();
    await keyValueStorage.setItem(
      draftKey(USER_ID),
      JSON.stringify(
        buildDraft(
          {
            title: "Restored lamp",
            categoryId: 2,
            price: "30",
            city: "Varna",
            description: "Saved before the app was closed.",
          },
          [],
        ),
      ),
    );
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
});
