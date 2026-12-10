import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import Module, { createRequire } from "node:module";
import path from "node:path";

type ProjectConfig = { rootDir: string };

type TransformResult = { output: [{ data: { code: string } }] };

type UniwindTransform = (
  config: object,
  projectRoot: string,
  filePath: string,
  data: Buffer,
  options: object,
) => Promise<TransformResult>;

const CSS_ENTRY = path.join("src", "global.css");

const SUPPORTED_UNIWIND_VERSION = "1.14.1";

function verifiedTransformerPath(uniwindRoot: string): string {
  const { version } = JSON.parse(
    readFileSync(path.join(uniwindRoot, "package.json"), "utf8"),
  ) as { version: string };
  if (version !== SUPPORTED_UNIWIND_VERSION) {
    throw new Error(
      `jest/uniwind.global-setup.ts drives Uniwind's internal Metro transformer and was written for uniwind ${SUPPORTED_UNIWIND_VERSION}, but ${version} is installed. Check that dist/metro/transformer.cjs still exports transform(config, projectRoot, filePath, data, options), then update SUPPORTED_UNIWIND_VERSION.`,
    );
  }
  const transformerPath = path.join(
    uniwindRoot,
    "dist",
    "metro",
    "transformer.cjs",
  );
  if (!existsSync(transformerPath)) {
    throw new Error(
      `jest/uniwind.global-setup.ts needs ${transformerPath}, which uniwind ${version} no longer ships. Jest cannot compile the Uniwind styles until the setup is updated.`,
    );
  }
  return transformerPath;
}

function compiledCssPath(rootDir: string): string {
  return path.join(
    rootDir,
    "node_modules",
    ".cache",
    "uniwind-jest",
    "global.css.js",
  );
}

function passThroughWorker(workerPath: string): Module {
  const worker = new Module(workerPath);
  worker.filename = workerPath;
  worker.loaded = true;
  worker.exports = {
    transform: async (
      _config: object,
      _projectRoot: string,
      _filePath: string,
      data: Buffer,
    ): Promise<TransformResult> => ({
      output: [{ data: { code: data.toString("utf8") } }],
    }),
  };
  return worker;
}

async function compileNativeCss(rootDir: string): Promise<string> {
  const requireFromApp = createRequire(path.join(rootDir, "package.json"));
  const uniwindRoot = path.dirname(
    requireFromApp.resolve("uniwind/package.json"),
  );
  const transformerPath = verifiedTransformerPath(uniwindRoot);
  const requireFromUniwind = createRequire(
    path.join(uniwindRoot, "package.json"),
  );
  const workerPath = requireFromUniwind.resolve("metro-transform-worker");
  const previousWorker = requireFromUniwind.cache[workerPath];
  requireFromUniwind.cache[workerPath] = passThroughWorker(workerPath);
  const previousCwd = process.cwd();
  process.chdir(rootDir);
  try {
    const { transform } = requireFromUniwind(transformerPath) as {
      transform: UniwindTransform;
    };
    const result = await transform(
      {
        uniwind: {
          cssEntryFile: `./${CSS_ENTRY.split(path.sep).join("/")}`,
          dtsFile: "./src/uniwind-types.d.ts",
          isExpoProject: false,
        },
      },
      rootDir,
      CSS_ENTRY,
      Buffer.from(""),
      {
        platform: "ios",
        type: "module",
        dev: false,
        customTransformOptions: {},
      },
    );
    return result.output[0].data.code;
  } finally {
    process.chdir(previousCwd);
    if (previousWorker === undefined) {
      Reflect.deleteProperty(requireFromUniwind.cache, workerPath);
    } else {
      requireFromUniwind.cache[workerPath] = previousWorker;
    }
  }
}

export default async function globalSetup(
  _globalConfig: object,
  projectConfig: ProjectConfig,
): Promise<void> {
  const outputFile = compiledCssPath(projectConfig.rootDir);
  const code = await compileNativeCss(projectConfig.rootDir);
  mkdirSync(path.dirname(outputFile), { recursive: true });
  writeFileSync(outputFile, code);
}
