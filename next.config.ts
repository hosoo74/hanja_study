import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // PDF 파서는 번들에 넣지 않고 Node가 직접 불러오게 한다 (워커 파일 경로 문제 방지)
  serverExternalPackages: ["pdf-parse", "pdfjs-dist"],
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
