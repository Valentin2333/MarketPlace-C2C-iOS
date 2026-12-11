import { useCategories, useCities } from "@marketplace/api-client/query";
import { VALIDATION_RULES } from "@marketplace/shared";
import { useMemo, useState } from "react";
import { Controller } from "react-hook-form";
import { ActivityIndicator, View } from "react-native";
import { useColorTokens } from "@/theme";
import {
  Banner,
  Chip,
  Icon,
  OfflineBanner,
  PressableScale,
  Skeleton,
  Text,
  TextField,
} from "@/ui";
import type { ListingEditor } from "../hooks/useListingEditor";
import { usePhotoSource } from "../hooks/usePhotoSource";
import { sellCopy } from "../model/copy";
import { fieldErrorMessage, normalizePriceInput } from "../model/listingForm";
import { CameraPrimer } from "./CameraPrimer";
import { CategoryPickerSheet } from "./CategoryPickerSheet";
import { PhotoPicker } from "./PhotoPicker";

const MAX_CITY_SUGGESTIONS = 5;

export function citySuggestions(
  cities: readonly string[] | undefined,
  input: string,
): string[] {
  const query = input.trim().toLowerCase();
  if (!cities || query === "") return [];
  return cities
    .filter((city) => {
      const name = city.toLowerCase();
      return name.startsWith(query) && name !== query;
    })
    .slice(0, MAX_CITY_SUGGESTIONS);
}

function phaseLabel(editor: ListingEditor, mode: "create" | "edit"): string {
  const { phase } = editor;
  switch (phase.kind) {
    case "preparing":
      return sellCopy.preparing;
    case "uploading":
      return sellCopy.uploading(phase.current, phase.total);
    case "saving":
      return mode === "create" ? sellCopy.publishing : sellCopy.saving;
    default:
      return "";
  }
}

export function ProgressRow({
  editor,
  mode,
}: {
  editor: ListingEditor;
  mode: "create" | "edit";
}) {
  const tokens = useColorTokens();
  if (editor.phase.kind === "idle") return null;
  return (
    <View
      className="mx-4 flex-row items-center gap-3 rounded-lg border border-separator bg-surface px-4 py-3"
      accessibilityRole="progressbar"
      accessibilityLiveRegion="polite"
      accessibilityLabel={phaseLabel(editor, mode)}
      testID="publish-progress"
    >
      <ActivityIndicator color={tokens.tint} />
      <Text tone="secondary">{phaseLabel(editor, mode)}</Text>
    </View>
  );
}

export type ListingFormFieldsProps = {
  editor: ListingEditor;
  mode: "create" | "edit";
};

export function ListingFormFields({ editor, mode }: ListingFormFieldsProps) {
  const { form, photos } = editor;
  const source = usePhotoSource(photos);
  const categories = useCategories();
  const cities = useCities();
  const [pickerOpen, setPickerOpen] = useState(false);
  const disabled = editor.busy;
  const cityValue = form.watch("city") ?? "";
  const suggestions = useMemo(
    () => citySuggestions(cities.data, cityValue),
    [cities.data, cityValue],
  );
  const categoryName = (id: number | undefined) =>
    categories.data?.find((category) => category.id === id)?.name;

  return (
    <View className="gap-6 pb-8 pt-2">
      {editor.online ? null : (
        <View className="px-4">
          <OfflineBanner message={sellCopy.offlineAction} />
        </View>
      )}
      {editor.banner ? (
        <View className="px-4">
          <Banner
            tone={editor.banner.tone}
            message={editor.banner.message}
            onDismiss={editor.dismissBanner}
            testID="editor-banner"
          />
        </View>
      ) : null}
      <ProgressRow editor={editor} mode={mode} />
      <PhotoPicker
        photos={photos.photos}
        disabled={disabled}
        onAdd={source.addPhotos}
        onRemove={photos.remove}
        onSetCover={photos.setCover}
        onMove={photos.move}
        onRetry={editor.submit}
      />
      <View className="gap-5 px-4">
        <Controller
          control={form.control}
          name="title"
          render={({ field, fieldState }) => (
            <TextField
              label={sellCopy.titleLabel}
              name={field.name}
              ref={field.ref}
              value={field.value ?? ""}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldErrorMessage(fieldState.error?.message)}
              disabled={disabled}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => form.setFocus("price")}
              autoCapitalize="sentences"
            />
          )}
        />
        <Controller
          control={form.control}
          name="categoryId"
          render={({ field, fieldState }) => {
            const error = fieldErrorMessage(fieldState.error?.message);
            const name = categoryName(field.value);
            return (
              <View className="gap-1.5">
                <Text
                  variant="subheadline"
                  tone="secondary"
                  weight="medium"
                  accessible={false}
                  importantForAccessibility="no"
                >
                  {sellCopy.categoryLabel}
                </Text>
                {categories.status === "pending" &&
                field.value !== undefined ? (
                  <Skeleton height={48} className="rounded-md" />
                ) : (
                  <PressableScale
                    disabled={disabled}
                    haptic="selection"
                    onPress={() => setPickerOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel={`${sellCopy.categoryLabel}, ${name ?? sellCopy.categoryPlaceholder}`}
                    accessibilityHint={error}
                    testID="field-categoryId"
                    className={
                      error
                        ? "min-h-12 flex-row items-center gap-2 rounded-md border-2 border-danger bg-surface px-[13px] hover:bg-fill"
                        : "min-h-12 flex-row items-center gap-2 rounded-md border border-border bg-surface px-3.5 hover:bg-fill"
                    }
                  >
                    <Text
                      className="flex-1"
                      tone={name ? "primary" : "secondary"}
                    >
                      {name ?? sellCopy.categoryPlaceholder}
                    </Text>
                    <Icon
                      name="chevron.right"
                      size={13}
                      color="labelTertiary"
                    />
                  </PressableScale>
                )}
                {error ? (
                  <View className="flex-row items-start gap-1.5">
                    <View className="pt-0.5">
                      <Icon name="error" size={14} color="danger" />
                    </View>
                    <Text
                      variant="footnote"
                      tone="danger"
                      accessibilityLiveRegion="polite"
                      className="shrink"
                    >
                      {error}
                    </Text>
                  </View>
                ) : null}
                <CategoryPickerSheet
                  visible={pickerOpen}
                  categories={categories.data}
                  status={categories.status}
                  error={categories.error}
                  retrying={categories.isFetching}
                  onRetry={() => categories.refetch()}
                  selectedId={field.value}
                  onSelect={(id) => {
                    field.onChange(id);
                    setPickerOpen(false);
                  }}
                  onClose={() => setPickerOpen(false)}
                />
              </View>
            );
          }}
        />
        <Controller
          control={form.control}
          name="price"
          render={({ field, fieldState }) => (
            <TextField
              label={sellCopy.priceLabel}
              name={field.name}
              ref={field.ref}
              value={field.value ?? ""}
              onChangeText={(text) => field.onChange(normalizePriceInput(text))}
              onBlur={field.onBlur}
              error={fieldErrorMessage(fieldState.error?.message)}
              disabled={disabled}
              keyboardType="decimal-pad"
              inputMode="decimal"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => form.setFocus("city")}
            />
          )}
        />
        <Controller
          control={form.control}
          name="city"
          render={({ field, fieldState }) => (
            <View className="gap-2">
              <TextField
                label={sellCopy.cityLabel}
                name={field.name}
                ref={field.ref}
                value={field.value ?? ""}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldErrorMessage(fieldState.error?.message)}
                disabled={disabled}
                autoComplete="off"
                textContentType="addressCity"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => form.setFocus("description")}
              />
              {suggestions.length > 0 ? (
                <View className="flex-row flex-wrap gap-2">
                  {suggestions.map((city) => (
                    <Chip
                      key={city}
                      label={city}
                      onPress={() => field.onChange(city)}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          )}
        />
        <Controller
          control={form.control}
          name="description"
          render={({ field, fieldState }) => {
            const length = (field.value ?? "").trim().length;
            return (
              <TextField
                label={sellCopy.descriptionLabel}
                name={field.name}
                ref={field.ref}
                value={field.value ?? ""}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldErrorMessage(fieldState.error?.message)}
                helper={`${length}/${VALIDATION_RULES.listing.descriptionMinLength}+ characters`}
                disabled={disabled}
                multiline
                numberOfLines={5}
                textAlignVertical="top"
              />
            );
          }}
        />
        <View className="flex-row items-start gap-3 rounded-lg bg-info-muted px-4 py-3">
          <View className="pt-0.5">
            <Icon name="info" size={18} color="info" />
          </View>
          <Text variant="subheadline" className="shrink">
            {sellCopy.prohibitedNotice}
          </Text>
        </View>
      </View>
      <CameraPrimer
        visible={source.primerOpen}
        onContinue={source.continuePrimer}
        onNotNow={source.dismissPrimer}
      />
    </View>
  );
}
