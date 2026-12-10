import type { Category } from "@marketplace/shared";
import { ScrollView } from "react-native";
import {
  EmptyState,
  ErrorState,
  ListRow,
  ListSection,
  SkeletonList,
  useErrorDescriber,
} from "@/ui";
import { sellCopy } from "../model/copy";
import { SheetModal } from "./SheetModal";

export type CategoryPickerSheetProps = {
  visible: boolean;
  categories: readonly Category[] | undefined;
  status: "pending" | "error" | "success";
  error: unknown;
  retrying: boolean;
  onRetry: () => void;
  selectedId: number | undefined;
  onSelect: (id: number) => void;
  onClose: () => void;
};

export function CategoryPickerSheet({
  visible,
  categories,
  status,
  error,
  retrying,
  onRetry,
  selectedId,
  onSelect,
  onClose,
}: CategoryPickerSheetProps) {
  const describe = useErrorDescriber();
  return (
    <SheetModal
      visible={visible}
      title={sellCopy.categoryLabel}
      onClose={onClose}
      testID="category-picker"
    >
      {categories ? (
        categories.length === 0 ? (
          <EmptyState icon="tag" title={sellCopy.categoriesEmpty} />
        ) : (
          <ScrollView contentContainerClassName="py-4">
            <ListSection>
              {categories.map((category) => (
                <ListRow
                  key={category.id}
                  title={category.name}
                  accessory={category.id === selectedId ? "check" : "none"}
                  selected={category.id === selectedId}
                  onPress={() => onSelect(category.id)}
                />
              ))}
            </ListSection>
          </ScrollView>
        )
      ) : status === "error" ? (
        <ErrorState
          kind={describe(error).kind}
          title={sellCopy.categoriesError}
          onRetry={onRetry}
          retrying={retrying}
        />
      ) : (
        <SkeletonList rows={8} />
      )}
    </SheetModal>
  );
}
