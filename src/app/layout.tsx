import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SWEI-On · 부산대학교 AI융합교육원",
  description:
    "부산대학교 AI융합교육원(SW중심대학·AI부트캠프)의 장학·해커톤·인턴십·교육 프로그램을 내 소속과 트랙에 맞춰 탐색하는 통합 플랫폼입니다.",
  icons: {
    icon: "/brand/ai4ax-icon.png",
    apple: "/brand/ai4ax-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0F2A52",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          as="style"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
