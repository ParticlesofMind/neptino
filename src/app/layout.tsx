import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Newsreader, Open_Sans } from "next/font/google";
import { AppRuntime } from "@/components/app/app-runtime";
import { StyleInspectorOverlay } from "@/components/dev/StyleInspectorOverlay";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { ThemeTokensProvider } from "@/components/providers/ThemeTokensProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

const openSans = Open_Sans({
  variable: "--font-open-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

// For words that belong to someone else: quotations, verse and spoken lines in a lesson.
const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  preload: false,
});

export const metadata: Metadata = {
  title: "Neptino",
  description: "Neptino learning platform",
  applicationName: "Neptino",
  appleWebApp: { capable: true, title: "Neptino", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

// "cover" lets the app draw behind the notch; shells add the safe-area padding.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} ${openSans.variable} ${newsreader.variable} antialiased`}
      >
        <ThemeTokensProvider />
        <AppRuntime />
        <QueryProvider>
          {children}
        </QueryProvider>
        {process.env.NODE_ENV === "development" && <StyleInspectorOverlay />}
      </body>
    </html>
  );
}
