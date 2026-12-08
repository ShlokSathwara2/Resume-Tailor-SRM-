import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { ClickRipple } from "@/components/click-ripple";
import { GlowCursorGate } from "@/components/glow-cursor-gate";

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
    default: "Resume Tailor — SRMIST CSE",
    template: "%s · Resume Tailor",
  },
  description:
    "Company intelligence, resume tailoring and placement prep for SRMIST KTR CSE.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <GlowCursorGate />
        <ClickRipple />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}
