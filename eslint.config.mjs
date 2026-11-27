import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "node_modules/**",
    "ICD-10/**",
    "src/data/**",
    "src/scripts/**",
    "src/assets/**",
    "mobileclip_blt.*",
    ".claude/**",
    ".opencode/**",
  ]),
]);

export default eslintConfig;
