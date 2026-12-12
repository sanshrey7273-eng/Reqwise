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
  title: {
    default: "Reqwise — Turn Vague Requests Into Clear Requirements",
    template: "%s | Reqwise",
  },
  description:
    "AI-powered project requirement analysis platform that separates confirmed requirements from unclear wording and missing decisions with verified source evidence.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#080909] text-[#F4F4F5] selection:bg-[#16D364]/30 selection:text-[#F4F4F5]">
        {children}
      </body>
    </html>
  );
}
