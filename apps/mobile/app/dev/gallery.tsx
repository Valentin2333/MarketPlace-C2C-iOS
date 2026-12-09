import { useRouter } from "expo-router";
import { GalleryScreen } from "@/ui";

export default function GalleryRoute() {
  const router = useRouter();
  return <GalleryScreen onOpenSheet={() => router.push("/dev/sheet")} />;
}
