import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Chat AI Agent — Multi-Model Playground",
  description:
    "A dark, dashboard-style multi-model chat playground powered by Z.ai GLM. Switch between every GLM model in one place.",
  keywords: [
    "Z.ai",
    "GLM",
    "Chat AI Agent",
    "Multi-Model Chat",
    "Next.js",
    "TypeScript",
  ],
  authors: [{ name: "Z.ai Team" }],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
  openGraph: {
    title: "Chat AI Agent — Multi-Model Playground",
    description: "Dark dashboard multi-model chat powered by Z.ai GLM.",
    siteName: "Z.ai",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Chat AI Agent — Multi-Model Playground",
    description: "Dark dashboard multi-model chat powered by Z.ai GLM.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${geistMono.variable} font-sans antialiased`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
