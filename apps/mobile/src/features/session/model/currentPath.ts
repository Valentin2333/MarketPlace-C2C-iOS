let currentPath = "/";

export function getCurrentPath(): string {
  return currentPath;
}

export function setCurrentPath(path: string): void {
  currentPath = path;
}
