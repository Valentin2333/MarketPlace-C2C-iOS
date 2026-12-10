import { realpathSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

type ResolverOptions = {
  basedir: string;
  rootDir?: string;
  defaultResolver: (request: string, options: ResolverOptions) => string;
};

type Roots = {
  uniwind: string;
  reactNativeEntry: string;
};

const REACT_NATIVE_ENTRY_SUFFIX = `${path.sep}react-native${path.sep}index.js`;

type Resolve = (request: string, options: ResolverOptions) => string;

let roots: Roots | undefined;

let reanimatedResolve: Resolve | undefined;

function getReanimatedResolve(options: ResolverOptions): Resolve {
  reanimatedResolve ??= createRequire(
    path.join(options.rootDir ?? options.basedir, "package.json"),
  )("react-native-reanimated/jest/resolver") as Resolve;
  return reanimatedResolve;
}

function fromProjectRoot(options: ResolverOptions): ResolverOptions {
  return { ...options, basedir: options.rootDir ?? options.basedir };
}

function packageRoot(name: string, options: ResolverOptions): string {
  const manifest = options.defaultResolver(
    `${name}/package.json`,
    fromProjectRoot(options),
  );
  return path.dirname(realpathSync(manifest));
}

function getRoots(options: ResolverOptions): Roots {
  roots ??= {
    uniwind: packageRoot("uniwind", options),
    reactNativeEntry: path.join(
      packageRoot("react-native", options),
      "index.js",
    ),
  };
  return roots;
}

function isInside(directory: string, root: string): boolean {
  return directory === root || directory.startsWith(`${root}${path.sep}`);
}

function isReactNativeInternal(directory: string): boolean {
  const marker = `${path.sep}node_modules${path.sep}`;
  const index = directory.lastIndexOf(marker);
  if (index === -1) return false;
  const tail = `${directory.slice(index + marker.length)}${path.sep}`;
  const fromReactNative =
    tail.startsWith(`react-native${path.sep}`) ||
    tail.startsWith(`@react-native${path.sep}`);
  const isAnimatedComponent = tail.includes(
    `${path.sep}Animated${path.sep}components${path.sep}`,
  );
  return fromReactNative && !isAnimatedComponent;
}

export default function resolve(
  request: string,
  options: ResolverOptions,
): string {
  const resolved = getReanimatedResolve(options)(request, options);
  if (!resolved.endsWith(REACT_NATIVE_ENTRY_SUFFIX)) return resolved;
  const { uniwind, reactNativeEntry } = getRoots(options);
  if (resolved !== reactNativeEntry) return resolved;
  if (isInside(options.basedir, uniwind)) return resolved;
  if (isReactNativeInternal(options.basedir)) return resolved;
  return options.defaultResolver(
    "uniwind/components",
    fromProjectRoot(options),
  );
}
