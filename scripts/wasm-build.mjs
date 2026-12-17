import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve, sep } from "node:path";

// rustc uses the last matching mapping. Keep paths containing spaces intact.
export function buildPaths(cwd, home = homedir(), cargo = process.env.CARGO_HOME || join(home, ".cargo")) {
  const roots = [
    [resolve(cwd, cargo), "/cargo"],
    [resolve(cwd), "/source"],
  ];
  const mappings = new Map();
  for (const [dir, alias] of roots) {
    for (const prefix of [dir, realpathSync(dir)]) {
      if (/[\u001f\r\n]/.test(prefix)) throw Error("Unsupported build path");
      mappings.set(prefix, alias);
    }
  }
  const flags = [...mappings].sort(([a], [b]) => a.length - b.length)
    .map(([from, to]) => "--remap-path-prefix=" + from + "=" + to);
  flags.push("-Cstrip=symbols");
  const forbidden = [...new Set([home, ...mappings.keys()])].map(p => p + sep);
  return { flags: flags.join("\x1f"), forbidden };
}

export function checkModule(bytes, forbidden) {
  if (forbidden.some(path => bytes.includes(path))) {
    throw Error("Reviewer still contains a local build path");
  }
  const compiled = new WebAssembly.Module(bytes);
  if (WebAssembly.Module.imports(compiled).length) throw Error("Reviewer requires host imports");
  const exports = new Map(WebAssembly.Module.exports(compiled).map(e => [e.name, e.kind]));
  for (const name of ["cs_alloc", "cs_free", "cs_compare", "cs_payments", "cs_review"]) {
    if (exports.get(name) !== "function") throw Error("Missing reviewer function " + name);
  }
  if (exports.get("memory") !== "memory") throw Error("Missing reviewer memory");
  return createHash("sha256").update(bytes).digest("hex");
}
