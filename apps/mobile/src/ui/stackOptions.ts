export function isDynamicRoute(name: string): boolean {
  return /\[[^\]]+\]/.test(name);
}

export function tabStackScreenOptions({ route }: { route: { name: string } }) {
  return {
    headerLargeTitleEnabled: true,
    headerShadowVisible: false,
    ...(isDynamicRoute(route.name) ? { title: "" } : {}),
  };
}
