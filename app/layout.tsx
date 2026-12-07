import type { Metadata } from "next";
import "./globals.css";

import { ThemeProvider } from "@/components/ThemeProvider";
import { Toaster } from "sonner";
import Navbar from "@/components/Navbar";
import ErrorBoundary from "@/components/ErrorBoundary";

import GlobalMaintenanceCheck from "@/components/GlobalMaintenanceCheck";
import { SessionRefresher } from "@/components/SessionRefresher";

export const metadata: Metadata = {
  title: "SVSU Campus Control Center | Entry-Exit System",
  description: "Entry and exit management system for SVSU campus | Security management system for SVSU campus | ",
  manifest: "/manifest.json?v=2",
  icons: {
    icon: [
      { url: "/favicon.svg?v=2", type: "image/svg+xml" },
      { url: "/favicon-32.png?v=2", sizes: "32x32", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png?v=2",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <meta name="theme-color" content="#4F46E5" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
      </head>
      <body className="antialiased min-h-screen bg-background text-foreground transition-colors duration-300">
        <div className="watermark" />
        <ThemeProvider>
          <GlobalMaintenanceCheck>
            <Toaster position="top-right" richColors />
            <SessionRefresher />
            <Navbar />
            <ErrorBoundary>
              {children}
            </ErrorBoundary>
          </GlobalMaintenanceCheck>
        </ThemeProvider>
      </body>
    </html>
  );
}


