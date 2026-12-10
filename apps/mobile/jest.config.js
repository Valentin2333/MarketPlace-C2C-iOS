const transformedPackages = [
  ".pnpm",
  "react-native",
  "@react-native",
  "@react-native-community",
  "expo",
  "@expo",
  "@expo-google-fonts",
  "react-navigation",
  "@react-navigation",
  "@sentry/react-native",
  "@shopify/flash-list",
  "uniwind",
];

export default {
  preset: "jest-expo/ios",
  resolver: "<rootDir>/jest/resolver.ts",
  globalSetup: "<rootDir>/jest/uniwind.global-setup.ts",
  setupFilesAfterEnv: ["<rootDir>/jest/setup.ts"],
  testEnvironmentOptions: {
    customExportConditions: ["react-native", "@marketplace/source"],
  },
  moduleNameMapper: {
    "\\.css$": "<rootDir>/node_modules/.cache/uniwind-jest/global.css.js",
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  transformIgnorePatterns: [
    `/node_modules/(?!(${transformedPackages.join("|")}))`,
    "/node_modules/react-native-reanimated/plugin/",
    "/node_modules/@react-native/babel-preset/",
  ],
  testPathIgnorePatterns: ["/node_modules/", "/dist/"],
};
