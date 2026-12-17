import assert from "node:assert/strict";
import { test } from "node:test";
import { join, sep } from "node:path";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { buildPaths, checkModule } from "./wasm-build.mjs";

test("remap source, linked cache and paths containing spaces as individual arguments", t => {
  const root = mkdtempSync(join(tmpdir(), "reviewer test "));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const source = join(root, "source");
  const cache = join(root, "cargo cache");
  const link = join(source, "cargo link");
  mkdirSync(cache);
  mkdirSync(source);
  symlinkSync(cache, link, "junction");
  const {flags, forbidden} = buildPaths(source, root, "cargo link");
  const args = flags.split("\x1f");
  const arg = (dir,alias) => "--remap-path-prefix=" + dir + "=" + alias;
  assert.ok(args.includes(arg(source, "/source")));
  assert.ok(args.includes(arg(link, "/cargo")));
  assert.ok(args.indexOf(arg(link, "/cargo")) > args.indexOf(arg(source, "/source")));
  assert.ok(args.some(s => s.endsWith("cargo cache=/cargo")));
  assert.ok(args.includes("-Cstrip=symbols"));
  assert.ok(forbidden.includes(root + sep));
  assert.ok(forbidden.includes(link + sep));
  assert.ok(forbidden.some(s => s.endsWith("cargo cache" + sep)));
});

test("reject a leaked source prefix, even in a valid custom section", () => {
  const bytes = readFileSync(new URL("../public/reviewer.wasm", import.meta.url));
  const marker = "/local-builder/";
  const payload = Buffer.from(marker);
  const altered = Buffer.concat([bytes, Buffer.from([0,payload.length+1,payload.length]),payload]);
  assert.equal(WebAssembly.validate(altered), true);
  assert.throws(() => checkModule(altered, [marker]), /build path/);
  assert.match(checkModule(bytes, [marker]), /^[a-f0-9]{64}$/);
});

test("reject a well-formed empty module and a module with a host dependency", () => {
  const header = Buffer.from("0061736d01000000", "hex");
  assert.throws(() => checkModule(header, []), /Missing reviewer function/);
  // Import a memory named mem from the module env.
  const needsHost = Buffer.concat([header, Buffer.from("020c0103656e76036d656d020000","hex")]);
  assert.equal(WebAssembly.validate(needsHost),true);
  assert.throws(() => checkModule(needsHost, []), /host imports/);
});
