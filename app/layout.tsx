export const metadata = {
  title: "通勤英语 · Commute English",
  description: "每天通勤路上练英语，用中文讲清楚，用英文开口练。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
        <meta name="theme-color" content="#0f766e" />
      </head>
      <body>{children}</body>
    </html>
  );
}
