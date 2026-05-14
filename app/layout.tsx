import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GEO Analyzer",
  description: "GEO 콘텐츠 최적화 분석 대시보드",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
