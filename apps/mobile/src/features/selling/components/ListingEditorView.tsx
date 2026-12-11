import { Stack, useRouter } from "expo-router";
import { useCallback } from "react";
import { View } from "react-native";
import {
  Button,
  HeaderAction,
  KeyboardScreen,
  Skeleton,
  SkeletonGroup,
  SkeletonText,
} from "@/ui";
import {
  type ListingEditorOptions,
  useListingEditor,
} from "../hooks/useListingEditor";
import { sellCopy } from "../model/copy";
import { ListingFormFields } from "./ListingFormFields";

export function closeEditor(router: ReturnType<typeof useRouter>): void {
  if (router.canGoBack()) router.back();
  else router.replace("/sell");
}

export type ListingEditorViewProps = Omit<ListingEditorOptions, "onDone"> & {
  onDone: (listingId: string) => void;
};

export function ListingEditorView(props: ListingEditorViewProps) {
  const router = useRouter();
  const editor = useListingEditor(props);
  const { mode } = props;
  const title = mode === "create" ? sellCopy.newTitle : sellCopy.editTitle;
  const actionLabel = mode === "create" ? sellCopy.publish : sellCopy.save;

  const onCancel = useCallback(async () => {
    if (await editor.requestClose()) closeEditor(router);
  }, [editor, router]);

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          headerShadowVisible: false,
          headerTitleAlign: "center",
          title,
          presentation: "modal",
          gestureEnabled: !editor.dirty && !editor.busy,
          headerLeft: () => (
            <HeaderAction side="left">
              <Button
                label={sellCopy.cancel}
                variant="plain"
                size="small"
                disabled={editor.phase.kind === "saving"}
                onPress={onCancel}
              />
            </HeaderAction>
          ),
          headerRight: () => (
            <HeaderAction side="right">
              <Button
                label={actionLabel}
                size="small"
                loading={editor.busy}
                disabled={!editor.online || editor.busy}
                accessibilityHint={
                  editor.online ? undefined : sellCopy.offlineAction
                }
                testID="submit-listing"
                onPress={editor.submit}
              />
            </HeaderAction>
          ),
        }}
      />
      <KeyboardScreen keyboardVerticalOffset={0}>
        <ListingFormFields editor={editor} mode={mode} />
      </KeyboardScreen>
    </>
  );
}

export function ListingEditorSkeleton({ title }: { title: string }) {
  return (
    <>
      <Stack.Screen
        options={{ headerShown: true, title, presentation: "modal" }}
      />
      <KeyboardScreen>
        <SkeletonGroup className="gap-6 p-4">
          <View className="flex-row gap-3">
            <Skeleton width={96} height={96} className="rounded-lg" />
            <Skeleton width={96} height={96} className="rounded-lg" />
          </View>
          <Skeleton height={48} className="rounded-md" />
          <Skeleton height={48} className="rounded-md" />
          <Skeleton height={48} className="rounded-md" />
          <SkeletonText lines={4} />
        </SkeletonGroup>
      </KeyboardScreen>
    </>
  );
}
