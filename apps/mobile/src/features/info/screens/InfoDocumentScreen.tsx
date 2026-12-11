import { View } from "react-native";
import { ScreenScroll, Text } from "@/ui";
import type { InfoBlock, InfoDocument } from "../model/content";

function blockKey(block: InfoBlock): string {
  return block.kind === "paragraph"
    ? block.text
    : block.items.map((item) => item.text).join("|");
}

function Block({ block }: { block: InfoBlock }) {
  if (block.kind === "paragraph") {
    return (
      <Text selectable className="leading-6">
        {block.text}
      </Text>
    );
  }
  return (
    <View className="gap-2">
      {block.items.map((item) => (
        <View key={item.lead ?? item.text} className="flex-row gap-2">
          <Text
            tone="secondary"
            importantForAccessibility="no"
            className="leading-6"
          >
            •
          </Text>
          <Text className="flex-1 leading-6" selectable>
            {item.lead ? (
              <Text weight="semibold">{`${item.lead} — `}</Text>
            ) : null}
            {item.text}
          </Text>
        </View>
      ))}
    </View>
  );
}

export type InfoDocumentScreenProps = {
  document: InfoDocument;
};

export function InfoDocumentScreen({ document }: InfoDocumentScreenProps) {
  return (
    <ScreenScroll
      contentContainerClassName="w-full max-w-[640px] gap-6 self-center px-4 py-6"
      testID={`info-${document.id}`}
      focusable
      accessibilityLabel={document.title}
    >
      <View className="gap-2">
        <Text variant="largeTitle" accessibilityRole="header">
          {document.title}
        </Text>
        <Text tone="secondary" className="leading-6">
          {document.lead}
        </Text>
        {document.lastUpdated ? (
          <Text variant="footnote" tone="secondary">
            {`Last updated: ${document.lastUpdated}`}
          </Text>
        ) : null}
      </View>
      {document.sections.map((section) => (
        <View key={section.title} className="gap-3">
          <Text variant="title3" accessibilityRole="header">
            {section.title}
          </Text>
          {section.blocks.map((block) => (
            <Block key={blockKey(block)} block={block} />
          ))}
        </View>
      ))}
    </ScreenScroll>
  );
}
