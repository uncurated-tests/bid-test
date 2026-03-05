import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "BidTest — Live Auctions",
  description: "Real-time auction platform",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen bg-gray-50`}>
        <header className="border-b border-gray-200 bg-white shadow-sm">
          <div className="mx-auto max-w-5xl px-4 py-4 flex items-center gap-3">
            <a href="/" className="text-xl font-bold text-indigo-600 tracking-tight">
              BidTest
            </a>
            <span className="text-gray-400 text-sm">Live Auctions</span>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
