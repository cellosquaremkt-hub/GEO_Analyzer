import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 서버 함수에서 fs로 읽는 정적 JSON/문서를 Vercel 서버 번들에 포함한다.
  outputFileTracingIncludes: {
    "/api/analyze": [
      "./data/content-db.json",
      "./docs/geo-guide-v2.md",
      "./docs/editor-prompt-v3.md",
    ],
  },
};

export default nextConfig;
