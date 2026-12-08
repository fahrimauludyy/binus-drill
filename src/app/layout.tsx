import type { Metadata } from "next";
import { JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "BINUS Exam & Quiz Practice",
  description:
    "Platform latihan ujian mandiri (Quiz, UTS, UAS) dan Arena Competitive Programming bahasa C untuk mahasiswa Computer Science BINUS.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${jetbrainsMono.variable} dark h-full antialiased`}
    >
      <head>
        <link
          rel="stylesheet"
          href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700,900&display=swap"
        />
      </head>
      <body className="min-h-full bg-[#090A0C] text-[#F3F4F6] font-sans leading-relaxed selection:bg-[#10B981]/25 selection:text-[#F3F4F6]">
        {children}
        <Toaster
          theme="dark"
          position="bottom-right"
          toastOptions={{
            style: {
              background: "#111317",
              border: "1px solid #22262E",
              color: "#F3F4F6",
              borderRadius: "14px",
            },
          }}
        />
      </body>
    </html>
  );
}
