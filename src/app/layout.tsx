import type { Metadata, Viewport } from "next";
import { Geist_Mono, Source_Sans_3, Source_Serif_4 } from "next/font/google";
import { AppRuntime } from "@/components/app/app-runtime";
import { StyleInspectorOverlay } from "@/components/dev/StyleInspectorOverlay";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { ThemeTokensProvider } from "@/components/providers/ThemeTokensProvider";
import "./globals.css";

// Folio: labels, controls and the chrome around a lesson.
const sourceSans = Source_Sans_3({
  variable: "--font-ui",
  subsets: ["latin"],
  weight: ["400", "600"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

// Folio: everything a student reads inside a lesson, and the voice of a source.
const sourceSerif = Source_Serif_4({
  variable: "--font-reading",
  subsets: ["latin"],
  style: ["normal", "italic"],
  weight: "variable",
  axes: ["opsz"],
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
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#faf8f3" }, { media: "(prefers-color-scheme: dark)", color: "#151412" }],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${sourceSans.variable} ${sourceSerif.variable} ${geistMono.variable}`}>
      <body
        suppressHydrationWarning
        className="antialiased"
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
