import { defineConfig, globalIgnores } from "eslint/config";
import { FlatCompat } from "@eslint/eslintrc";

// Next.js 15의 기존 ESLint 프리셋을 Flat Config 환경에서 사용할 수 있게 변환한다.
const compat = new FlatCompat({
  baseDirectory: import.meta.dirname,
});

// 앱 전체 ESLint 규칙과 생성 산출물 제외 대상을 한 곳에서 관리한다.
const eslintConfig = defineConfig([
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
