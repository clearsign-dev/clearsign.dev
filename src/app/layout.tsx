import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClearSign — Safe transaction review",
  description: "Compare Safe transactions with an independent payment list. Inspect recipients, amounts and the full signing hash locally.",
  referrer: "no-referrer",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={GeistSans.variable + " " + GeistMono.variable}>
    <body>{children}</body>
  </html>;
}
