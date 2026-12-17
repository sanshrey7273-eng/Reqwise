import { Suspense } from "react";
import type { Metadata } from "next";
import {
  Changa_One,
  Inter,
  JetBrains_Mono,
  Libre_Baskerville,
} from "next/font/google";
import { GlobalBackground } from "@/components/layout/global-background";
import { GlobalPageTransition } from "@/components/layout/global-page-transition";
import { NavigationLoader } from "@/components/layout/navigation-loader";
import "./globals.css";

const changaOne = Changa_One({
  variable: "--font-changa-one",
  subsets: ["latin"],
  weight: "400",
  style: "normal",
  display: "swap",
});

const libreBaskerville = Libre_Baskerville({
  variable: "--font-libre-baskerville",
  subsets: ["latin"],
  weight: "variable",
  style: "normal",
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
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
      className={`${changaOne.variable} ${libreBaskerville.variable} ${inter.variable} ${jetbrainsMono.variable} h-full bg-[#0D1B2A] antialiased`}
    >
      <body className="relative flex min-h-full flex-col bg-transparent font-body text-[#F4F1DE] selection:bg-[#D4C4A8] selection:text-[#0D1B2A]">
        <GlobalBackground />
        <Suspense fallback={null}>
          <NavigationLoader />
        </Suspense>
        <div className="relative z-10 flex min-h-full flex-1 flex-col">
          <Suspense fallback={children}>
            <GlobalPageTransition>{children}</GlobalPageTransition>
          </Suspense>
        </div>
      </body>
    </html>
  );
}
