import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { ClickRipple } from "@/components/click-ripple";
import GlowCursor from "@/components/glow-cursor";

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
        <div
          className="pointer-events-none fixed inset-0 z-20"
          aria-hidden="true"
        >
          <GlowCursor
            color="#8b5cf6"
            secondaryColor="#22d3ee"
            intensity={0.95}
            trailWidth={2.4}
            linger={1.35}
            glow={1.05}
            hotspot={0.55}
            followSpeed={0.55}
            grain={0.05}
            clickBurst
            quality="medium"
            theme="dark"
            maxDevicePixelRatio={1.5}
            className="h-full w-full"
          />
        </div>
        <ClickRipple />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}
