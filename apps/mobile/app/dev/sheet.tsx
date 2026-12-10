import { useRouter } from "expo-router";
import { SheetDemo } from "@/ui/gallery";

export default function SheetDemoRoute() {
  const router = useRouter();
  return <SheetDemo onDismiss={() => router.back()} />;
}
