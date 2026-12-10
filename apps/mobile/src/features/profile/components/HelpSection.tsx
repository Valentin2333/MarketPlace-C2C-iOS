import { type Href, useRouter } from "expo-router";
import { ListRow, ListSection } from "@/ui";

export type HelpSectionProps = {
  header: string;
  footer?: string;
};

export function HelpSection({ header, footer }: HelpSectionProps) {
  const router = useRouter();
  const open = (path: string) => () => router.push(path as Href);
  return (
    <ListSection header={header} footer={footer}>
      <ListRow title="Help & FAQ" icon="help" onPress={open("/faq")} />
      <ListRow
        title="What you can't sell"
        icon="block"
        onPress={open("/prohibited-items")}
      />
      <ListRow
        title="Terms & Conditions"
        icon="info"
        onPress={open("/terms")}
      />
      <ListRow title="Privacy Policy" icon="lock" onPress={open("/privacy")} />
    </ListSection>
  );
}
