import { useRouter } from "expo-router";
import { Button, MessageScreen } from "@/ui";
import { moderationCopy } from "../model/copy";

export function NotFoundState() {
  const router = useRouter();
  return (
    <MessageScreen
      title={moderationCopy.notFound.title}
      body={moderationCopy.notFound.body}
      action={
        <Button
          label={moderationCopy.notFound.action}
          variant="plain"
          className="self-center"
          onPress={() => router.replace("/listings")}
        />
      }
    />
  );
}
