import "./globals.css";

export const metadata = {
  title: "KieKie - 쿠키 프라이버시 연구",
  description: "쿠키 추적과 프라이버시를 다마고치로 시각화하는 연구용 앱",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/galmuri/dist/galmuri.css"
          crossOrigin="anonymous"
        />
      </head>
      <body suppressHydrationWarning={true}>{children}</body>
    </html>
  );
}
