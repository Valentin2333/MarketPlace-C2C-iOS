import { zodResolver } from "@hookform/resolvers/zod";
import {
  useApiClient,
  useCities,
  useUpdateProfile,
} from "@marketplace/api-client/query";
import {
  type ProfileFormValues,
  profileFormSchema,
  toProfileUpdateBody,
} from "@marketplace/shared";
import { Stack, useRouter } from "expo-router";
import { type ComponentRef, useMemo, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Pressable, type TextInput, View } from "react-native";
import { useAuthActions, useSession } from "@/features/session";
import { haptics } from "@/platform/haptics";
import { useIsOnline } from "@/platform/network";
import {
  Avatar,
  Banner,
  Button,
  Chip,
  confirm,
  HeaderAction,
  KeyboardScreen,
  OfflineBanner,
  showToast,
  Text,
  TextField,
} from "@/ui";
import { SignedInGate } from "../components/SignedInGate";
import { useAvatarChoice } from "../hooks/useAvatarChoice";
import { profileCopy } from "../model/copy";
import { profileErrorView, uploadErrorView } from "../model/errors";
import { citySuggestions, fieldMessage } from "../model/forms";

function EditProfileForm() {
  const router = useRouter();
  const api = useApiClient();
  const online = useIsOnline();
  const { user } = useSession();
  const { updateUser } = useAuthActions();
  const update = useUpdateProfile();
  const cities = useCities();
  const avatar = useAvatarChoice();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const cityRef = useRef<ComponentRef<typeof TextInput>>(null);

  const { control, handleSubmit, formState, setValue } =
    useForm<ProfileFormValues>({
      resolver: zodResolver(profileFormSchema),
      defaultValues: { name: user?.name ?? "", city: user?.city ?? "" },
    });
  const cityValue = useWatch({ control, name: "city" });
  const suggestions = useMemo(
    () => citySuggestions(cities.data, cityValue),
    [cities.data, cityValue],
  );
  const dirty = formState.isDirty || avatar.picked !== null;
  const displayName = user?.name ?? profileCopy.unnamed;

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/profile");
  };

  const cancel = async () => {
    if (!dirty) {
      close();
      return;
    }
    const discard = await confirm({
      title: profileCopy.discardTitle,
      message: profileCopy.discardMessage,
      confirmLabel: "Discard",
      cancelLabel: "Keep editing",
      destructive: true,
    });
    if (discard) close();
  };

  const onSubmit = handleSubmit(
    async (values) => {
      setError(null);
      setSaving(true);
      let avatarUrl: string | undefined;
      try {
        if (avatar.picked) {
          try {
            avatarUrl = (await api.uploads.upload(avatar.picked.upload.file))
              .url;
          } catch (uploadError) {
            haptics.notify("error");
            setError(uploadErrorView(uploadError).message);
            return;
          }
        }
        const body = toProfileUpdateBody(values);
        const profile = await update.mutateAsync(
          avatarUrl ? { ...body, avatarUrl } : body,
        );
        await updateUser({
          name: profile.name,
          city: profile.city,
          avatarUrl: profile.avatarUrl,
        });
        haptics.notify("success");
        showToast({ message: profileCopy.profileUpdated, tone: "success" });
        close();
      } catch (saveError) {
        haptics.notify("error");
        if (avatarUrl) {
          void api.uploads.delete([avatarUrl]).catch(() => undefined);
        }
        setError(profileErrorView(saveError, profileCopy.saveFailed).message);
      } finally {
        setSaving(false);
      }
    },
    () => haptics.notify("error"),
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: profileCopy.editTitle,
          gestureEnabled: !dirty,
          headerLeft: () => (
            <HeaderAction side="left">
              <Button
                label="Cancel"
                variant="plain"
                onPress={() => void cancel()}
                testID="edit-cancel"
              />
            </HeaderAction>
          ),
          headerRight: () => (
            <HeaderAction side="right">
              <Button
                label="Save"
                variant="plain"
                loading={saving}
                disabled={!online || saving || avatar.preparing}
                onPress={() => void onSubmit()}
                testID="edit-save-header"
              />
            </HeaderAction>
          ),
        }}
      />
      <KeyboardScreen contentContainerClassName="gap-5 px-4 py-6">
        {online ? null : <OfflineBanner message={profileCopy.offlineAction} />}
        {(error ?? avatar.problem) ? (
          <Banner
            tone="danger"
            message={error ?? avatar.problem ?? ""}
            testID="form-banner"
          />
        ) : null}
        <View className="items-center gap-2">
          <Pressable
            accessible={false}
            focusable={false}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            onPress={avatar.choose}
            className="items-center justify-center rounded-full"
          >
            <Avatar
              name={displayName}
              uri={avatar.picked?.uri ?? user?.avatarUrl ?? null}
              size="xlarge"
              decorative
            />
          </Pressable>
          <Button
            label={avatar.picked ? "Choose a different photo" : "Change photo"}
            variant="plain"
            className="self-center"
            loading={avatar.preparing}
            onPress={avatar.choose}
            testID="avatar-button"
          />
        </View>
        <Controller
          control={control}
          name="name"
          render={({ field, fieldState }) => (
            <TextField
              label="Name"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldMessage(fieldState.error?.message)}
              autoComplete="name"
              textContentType="name"
              autoCapitalize="words"
              returnKeyType="next"
              onSubmitEditing={() => cityRef.current?.focus()}
              testID="edit-name"
            />
          )}
        />
        <View className="gap-2">
          <Controller
            control={control}
            name="city"
            render={({ field, fieldState }) => (
              <TextField
                ref={cityRef}
                label="City"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldMessage(fieldState.error?.message)}
                helper={profileCopy.cityHelper}
                textContentType="addressCity"
                autoCapitalize="words"
                clearable
                returnKeyType="done"
                onSubmitEditing={() => void onSubmit()}
                testID="edit-city"
              />
            )}
          />
          {suggestions.length > 0 ? (
            <View
              className="flex-row flex-wrap gap-2"
              accessibilityLabel="City suggestions"
            >
              {suggestions.map((city) => (
                <Chip
                  key={city}
                  label={city}
                  icon="location"
                  onPress={() =>
                    setValue("city", city, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                />
              ))}
            </View>
          ) : null}
        </View>
        {user?.email ? (
          <Text variant="footnote" tone="secondary">
            {`Signed in as ${user.email}. Your email can't be changed.`}
          </Text>
        ) : null}
        <Button
          label="Save"
          size="large"
          fullWidth
          loading={saving}
          disabled={!online || saving || avatar.preparing}
          onPress={() => void onSubmit()}
          testID="edit-save"
        />
      </KeyboardScreen>
    </>
  );
}

export function EditProfileScreen() {
  return (
    <SignedInGate returnTo="/profile/edit">
      <EditProfileForm />
    </SignedInGate>
  );
}
