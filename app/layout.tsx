import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "한자 학습 카드",
  description: "유인물이나 문서에서 한자를 뽑아 카드로 외우는 학습 서비스",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
