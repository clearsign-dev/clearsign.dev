import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const repository = "https://github.com/clearsign-dev/clearsign.git";
const commit = "9e2705a9153bd0071b748d71c71fc9ceded49b28";
const target = "wasm32-unknown-unknown";

function fetchEngine(cwd) {
  if (!/^[0-9a-f]{40}$/.test(commit)) {
    throw new Error("Pin the engine to a full Git commit SHA");
  }

  // The public engine checkout must also work on PRs without credentials.
  const git = (...args) =>
    execFileSync("git", ["-c", "credential.helper=", "-c", "http.extraHeader=", ...args], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    });

  git("init", "--quiet");
  git("fetch", "--depth=1", "--no-tags", repository, commit);
  git("checkout", "--quiet", "--detach", "FETCH_HEAD");
  const actual = git("rev-parse", "HEAD").trim();
  if (actual !== commit) {
    throw new Error(`Expected engine commit ${commit}, checked out ${actual}`);
  }
  console.log(`Verified engine commit ${actual}`);
}

function buildEngine(checkout) {
  // Use the toolchain pinned by the checked-out repository.
  const cwd = join(checkout, "signing-core");
  const targetDir = join(cwd, "target");
  execFileSync("rustup", ["target", "add", target], { cwd, stdio: "inherit" });
  execFileSync(
    "cargo",
    ["build", "--release", "--locked", "-p", "clearsign-wasm", "--target", target],
    { cwd, stdio: "inherit", env: { ...process.env, CARGO_TARGET_DIR: targetDir } },
  );

  const bytes = readFileSync(join(targetDir, target, "release", "clearsign_wasm.wasm"));
  const exports = WebAssembly.Module.exports(new WebAssembly.Module(bytes));
  const missing = ["cs_compare", "cs_payments", "cs_review"].filter(
    (name) => !exports.some((entry) => entry.name === name && entry.kind === "function"),
  );
  if (missing.length) {
    throw new Error(`Reviewer is missing WASM function exports: ${missing.join(", ")}`);
  }

  writeFileSync(new URL("../public/reviewer.wasm", import.meta.url), bytes);
  console.log(`Wrote public/reviewer.wasm (${bytes.length} bytes)`);
}

const args = process.argv.slice(2);
if (args.length === 0) {
  const checkout = mkdtempSync(join(tmpdir(), "clearsign-"));
  try {
    fetchEngine(checkout);
    buildEngine(checkout);
  } finally {
    rmSync(checkout, { recursive: true, force: true });
  }
} else if (args.length === 2 && args[0] === "--local" && args[1]) {
  buildEngine(resolve(args[1]));
} else {
  throw new Error("Usage: node scripts/engine.mjs [--local /path/to/checkout]");
}
