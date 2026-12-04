import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// The font file lives in the project (app/fonts), so building the site never needs the internet.
const jakarta = localFont({
  src: "./fonts/PlusJakartaSans-Variable.woff2",
  variable: "--font-jakarta",
  weight: "200 800",
  display: "swap",
});

export const metadata: Metadata = {
  title: "EASE Exams Pribadi Depok",
  description: "EASE exam week management for Pribadi Bilingual Boarding School",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1f6fb2",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${jakarta.variable} antialiased`}>{children}</body>
    </html>
  );
}
