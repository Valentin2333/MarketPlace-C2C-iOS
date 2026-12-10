import { ApiClientProvider, queryKeys } from "@marketplace/api-client/query";
import type { Conversation, Message } from "@marketplace/shared";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppDataContext } from "@/data/context";
import {
  createTestAppData,
  type FakeRoute,
  type TestAppData,
  testUser,
} from "@/data/testing";

export const me = testUser;
export const otherId = "22222222-2222-4222-8222-222222222222";
export const listingId = "33333333-3333-4333-8333-333333333333";

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

export type Routes = Record<
  string,
  FakeRoute | (() => FakeRoute | Promise<FakeRoute>)
>;

export const authRoutes: Routes = {
  "POST /auth/refresh": {
    status: 200,
    body: { accessToken: "access-1", refreshToken: "refresh-2" },
  },
};

export function createMessagesApp(routes: Routes): TestAppData {
  const app = createTestAppData({
    routes: { ...authRoutes, ...routes },
    refreshToken: "refresh-1",
  });
  app.data.queryClient.setQueryData(queryKeys.auth.me(), me);
  return app;
}

export function TestProviders({
  app,
  children,
}: {
  app: TestAppData;
  children: ReactNode;
}) {
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <AppDataContext value={app.data}>
        <QueryClientProvider client={app.data.queryClient}>
          <ApiClientProvider client={app.data.api}>
            {children}
          </ApiClientProvider>
        </QueryClientProvider>
      </AppDataContext>
    </SafeAreaProvider>
  );
}

export function message(
  id: number,
  from: "me" | "other",
  body: string,
  createdAt: string,
  readAt: string | null = null,
): Message {
  return {
    id: `44444444-4444-4444-8444-${id.toString().padStart(12, "0")}`,
    sender_id: from === "me" ? me.id : otherId,
    receiver_id: from === "me" ? otherId : me.id,
    body,
    created_at: createdAt,
    read_at: readAt,
  };
}

export function conversation(
  overrides: Partial<Conversation> = {},
): Conversation {
  return {
    listingId,
    otherId,
    lastBody: "Is it still available?",
    lastAt: new Date().toISOString(),
    lastFromMe: false,
    unread: 2,
    listing: { id: listingId, title: "Road bike", imageUrl: null },
    other: { id: otherId, name: "Maria Seller", avatarUrl: null },
    ...overrides,
  };
}
