import { UPLOAD_FIELD_NAME } from "@marketplace/shared";

export interface NativeUploadFile {
  uri: string;
  name: string;
  type: string;
}

export type UploadFile = Blob | NativeUploadFile;

export const DEFAULT_UPLOAD_FILE_NAME = "photo.jpg";

export function isBlobFile(file: UploadFile): file is Blob {
  return typeof Blob !== "undefined" && file instanceof Blob;
}

function blobName(file: Blob, fileName: string | undefined): string {
  if (fileName) return fileName;
  if (typeof File !== "undefined" && file instanceof File && file.name) {
    return file.name;
  }
  return DEFAULT_UPLOAD_FILE_NAME;
}

export function createUploadFormData(
  file: UploadFile,
  fileName?: string,
): FormData {
  const form = new FormData();
  if (isBlobFile(file)) {
    form.append(UPLOAD_FIELD_NAME, file, blobName(file, fileName));
    return form;
  }
  const nativeFile: NativeUploadFile = {
    uri: file.uri,
    name: fileName ?? file.name,
    type: file.type,
  };
  form.append(UPLOAD_FIELD_NAME, nativeFile as unknown as Blob);
  return form;
}
