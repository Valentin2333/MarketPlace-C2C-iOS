import { View } from "react-native";
import { openUrl } from "@/platform/linking";
import { Button, ScreenScroll, Text } from "@/ui";
import {
  type InfoBlock,
  type InfoDocument,
  SUPPORT_EMAIL,
} from "../model/content";

function blockKey(block: InfoBlock): string {
  return block.kind === "paragraph"
    ? block.text
    : block.items.map((item) => item.text).join("|");
}

function Block({ block }: { block: InfoBlock }) {
  if (block.kind === "paragraph") {
    return <Text selectable>{block.text}</Text>;
  }
  return (
    <View className="gap-2" accessibilityRole="list">
      {block.items.map((item) => (
        <View key={item.lead ?? item.text} className="flex-row gap-2">
          <Text tone="secondary" importantForAccessibility="no">
            •
          </Text>
          <Text className="flex-1" selectable>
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
      contentContainerClassName="gap-6 px-5 py-6"
      testID={`info-${document.id}`}
    >
      <View className="gap-2">
        <Text variant="largeTitle" weight="bold" accessibilityRole="header">
          {document.title}
        </Text>
        <Text tone="secondary">{document.lead}</Text>
        {document.lastUpdated ? (
          <Text variant="footnote" tone="secondary">
            {`Last updated: ${document.lastUpdated}`}
          </Text>
        ) : null}
      </View>
      {document.sections.map((section) => (
        <View key={section.title} className="gap-3">
          <Text variant="title3" weight="semibold" accessibilityRole="header">
            {section.title}
          </Text>
          {section.blocks.map((block) => (
            <Block key={blockKey(block)} block={block} />
          ))}
        </View>
      ))}
      <Button
        label="Contact support"
        variant="tinted"
        icon="mail"
        fullWidth
        accessibilityLabel={`Contact support at ${SUPPORT_EMAIL}`}
        onPress={() => void openUrl(`mailto:${SUPPORT_EMAIL}`)}
      />
    </ScreenScroll>
  );
}
