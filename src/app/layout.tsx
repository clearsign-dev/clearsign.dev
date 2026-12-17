import { product } from "./brand";
import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

const title = product + " — Safe transaction review";
const description = "Compare Safe transactions with an independent payment list. Inspect recipients, amounts and the full signing hash locally.";
const site = (process.env.SITE_URL || "https://clearsign-dev.github.io/clearsign.dev").replace(/\/+$/, "") + "/";
const image = { url: site + "images/share.png", width: 1200, height: 630,
  alt: product + " — One digit can change who gets paid. Compare a Safe proposal with a payment list." };

export const metadata: Metadata = {
  title, description,
  openGraph: { title, description, type: "website", siteName: product, images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image] },
  referrer: "no-referrer",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={GeistSans.variable + " " + GeistMono.variable}>
    <body>{children}</body>
  </html>;
}
