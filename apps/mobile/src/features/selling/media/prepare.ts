import { IMAGE_LIMITS } from "@marketplace/shared";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { fitWithin } from "../model/photos";

export interface PreparedPhoto {
  uri: string;
  width: number;
  height: number;
}

export async function preparePhoto(source: {
  uri: string;
  width: number;
  height: number;
}): Promise<PreparedPhoto> {
  const context = ImageManipulator.manipulate(source.uri);
  const target = fitWithin(
    source.width,
    source.height,
    IMAGE_LIMITS.listing.maxDimension,
  );
  if (target) context.resize(target);
  const image = await context.renderAsync();
  const saved = await image.saveAsync({
    format: SaveFormat.JPEG,
    compress: IMAGE_LIMITS.listing.quality,
  });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}
