import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SetupNeeded } from "@/components/setup-needed";
import { missingSetup } from "@/lib/config";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Zebrafish Maintenance", template: "%s · Zebrafish Maintenance" },
  description: "Breeding log, tank schedule, lab chat and facility notes for zebrafish labs.",
  applicationName: "Zebrafish Maintenance",
  appleWebApp: { capable: true, title: "Zebrafish", statusBarStyle: "default" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0891b2",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const missing = missingSetup();
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full">{missing.length ? <SetupNeeded missing={missing} /> : children}</body>
    </html>
  );
}
