import { useRouter } from "expo-router";
import { GalleryScreen } from "@/ui/gallery";

export default function GalleryRoute() {
  const router = useRouter();
  return <GalleryScreen onOpenSheet={() => router.push("/dev/sheet")} />;
}
