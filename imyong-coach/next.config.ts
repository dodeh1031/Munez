import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 프로그램을 준비(빌드·개발 서버 시작)한 시각 — '오류 정보 복사'에 넣어 어떤 버전인지 알 수 있게
  env: { APP_BUILT_AT: new Date().toISOString() },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
