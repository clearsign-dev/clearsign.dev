import type { Metadata } from "next";
import { product } from "./brand";

// GitHub Pages includes the project path in base_url. Keep that prefix on
// deep links and use a trailing slash to match the static export.
const site = (process.env.SITE_URL || "https://clearsign-dev.github.io/clearsign.dev").replace(/\/+$/, "") + "/";
const image = {
  url: site + "images/share.png",
  width: 1200,
  height: 630,
  alt: product + " — One digit can change who gets paid. Compare a Safe proposal with a payment list.",
};

export function pageMetadata(path: "" | "privacy/" | "demo/", title: string, description: string): Metadata {
  const url = new URL(path, site).href;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website", siteName: product, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
