import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { NextConfig } from "next";

// A static site: `npm run build` writes plain files to out/, which any static
// host can serve. There is no server and nothing runs at request time.
//
// BASE_PATH is set by the deploy workflow from what GitHub Pages reports. On
// <org>.github.io/clearsign.dev/ it is "/clearsign.dev", and without it every
// script and stylesheet on the page 404s. On a custom domain it is empty and
// the paths are already right. Leaving it to the workflow means the site does
// not need editing when the domain is bought.
const basePath = process.env.BASE_PATH ?? "";

// Bind this JavaScript build to its exact engine, including local development builds.
const reviewerHash = createHash("sha256").update(readFileSync("public/reviewer.wasm")).digest("hex");
if (readFileSync("public/reviewer-sha256.txt","utf8") !== reviewerHash + "  reviewer.wasm\n") {
  throw Error("Stale reviewer. Run node scripts/engine.mjs before building.");
}

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath, NEXT_PUBLIC_REVIEWER_SHA256: reviewerHash },
  assetPrefix: basePath || undefined,
  images: { unoptimized: true },
  trailingSlash: true,
};

export default nextConfig;
