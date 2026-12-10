import { Card, PlaceholderScreen, Text } from "@/ui";

export default function BrowseRoute() {
  return (
    <PlaceholderScreen description="The listings feed, search and filters land here.">
      <Card className="gap-2">
        <Text variant="headline" tone="tint">
          Styled with Uniwind
        </Text>
        <Text tone="secondary">
          This card only uses className. Its colors come from the design tokens
          and follow the system appearance.
        </Text>
      </Card>
    </PlaceholderScreen>
  );
}
