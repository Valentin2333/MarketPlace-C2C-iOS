import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { fitWithin, type ImageProfile } from "./profiles";

export interface ImageSource {
  uri: string;
  width: number;
  height: number;
}

export interface PreparedPhoto {
  uri: string;
  width: number;
  height: number;
  size: number | null;
}

async function byteSize(uri: string): Promise<number | null> {
  try {
    const response = await fetch(uri);
    const blob = await response.blob();
    return typeof blob.size === "number" ? blob.size : null;
  } catch {
    return null;
  }
}

export async function preparePhoto(
  source: ImageSource,
  profile: ImageProfile,
): Promise<PreparedPhoto> {
  const context = ImageManipulator.manipulate(source.uri);
  const target = fitWithin(source.width, source.height, profile.maxDimension);
  if (target) context.resize(target);
  const image = await context.renderAsync();
  const saved = await image.saveAsync({
    format: SaveFormat.JPEG,
    compress: profile.quality,
  });
  return {
    uri: saved.uri,
    width: saved.width,
    height: saved.height,
    size: await byteSize(saved.uri),
  };
}
