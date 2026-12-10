import { useLocalSearchParams } from "expo-router";
import { idParam, indexParam, PhotoViewerScreen } from "@/features/listings";

export default function PhotoViewerRoute() {
  const params = useLocalSearchParams<{ id: string; index?: string }>();
  return (
    <PhotoViewerScreen
      id={idParam(params.id)}
      initialIndex={indexParam(params.index)}
    />
  );
}
