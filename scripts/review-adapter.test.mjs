// Exercise the actual browser adapter and compiled module without a server or network.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { directTransfer } from "./direct-transfer.mjs";
import { base, review } from "../src/app/engine.ts";

const file = path => readFileSync(new URL("../" + path, import.meta.url));
const fixture = name => file("src/app/fixtures/" + name + ".json").toString();
const safe = fixture("safe");
const legacy = fixture("bybit");
const list = fixture("plan");
const input = {mode:"single", left:"", right:safe, chain:"1", version:"0"};
const wasm = file("public/reviewer.wasm");
const digest = createHash("sha256").update(wasm).digest("hex");
const outside = "18446744073709551616";

test("reject invalid settings before requesting the engine", async t => {
  const fetch = t.mock.method(globalThis,"fetch", async () => new Response(wasm));
  for (const mode of ["single","pair"]) {
    const args = {...input, mode, left:safe};
    for (const version of [null,undefined,1,""," 0"," 3","01","3e0","1.0","2","-1","4294967299"]) {
      await assert.rejects(review({...args, version}), /Safe domain/);
    }
    for (const chain of [1,1n,["1"],"", "0","-1","+1","01"," 1","1.0",outside]) {
      await assert.rejects(review({...args, chain}), /chain ID/);
    }
  }
  await assert.rejects(review({...input, mode:"other", left:safe}), /review mode/);
  assert.equal(fetch.mock.callCount(),0);
});

test("retry a stale module, then use only the pinned bytes for each supported mode", async t => {
  const before = process.env.NEXT_PUBLIC_REVIEWER_SHA256;
  t.after(() => {
    if (before === undefined) delete process.env.NEXT_PUBLIC_REVIEWER_SHA256;
    else process.env.NEXT_PUBLIC_REVIEWER_SHA256 = before;
  });
  process.env.NEXT_PUBLIC_REVIEWER_SHA256 = digest;
  // First response is valid Wasm with no exports. It must be rejected on digest alone.
  const stale = Uint8Array.of(0,97,115,109,1,0,0,0);
  let first = true;
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    const bytes = first ? stale : wasm;
    first = false;
    return new Response(bytes);
  });
  await assert.rejects(review(input), /could not load or be verified/);
  for (const [right,version] of [[safe,"3"],[safe,"0"],[legacy,"1"],[legacy,"0"]]) {
    const {candidate} = await review({...input,right,version});
    assert.equal(candidate.hash,JSON.parse(right).safeTxHash);
    assert.equal(candidate.hashConfirmed,true);
    assert.equal(candidate.chainBound,right===safe);
    if (right === legacy) {
      assert.equal(candidate.domain, "v1.1.x"); // API v1 identifier for both legacy versions.
      assert.ok(candidate.findings.some(({code,message}) =>
        code === "SIGNATURE_NOT_CHAIN_BOUND" && message.includes("could be reused on another network")));
      assert.ok(candidate.sections.some(({fields}) => fields.some(([name,value]) =>
        name === "Contract version domain" && value === "v1.1.x or v1.2.0")));
    }
  }
  const pair = await review({...input,mode:"pair",left:safe,version:"3"});
  assert.equal(pair.reference.hash, pair.candidate.hash);
  assert.deepEqual(pair.changes,[]);
  // The list owns the chain selection. Hidden fields must not influence it.
  const report = await review({...input,mode:"list", left:list, version:"unused",chain:"unused"});
  assert.equal(report.chainId,"1");
  assert.equal(report.payments.length,4);
  assert.deepEqual(report.changes,[]);
  assert.equal(report.candidate.severity,"blind");
  // Compare against single-record review with the same chain supplied as text.
  // The two adjacent values above MAX_SAFE_INTEGER must remain distinct.
  const hashes=new Set();
  for (const chain of ["9007199254740991","9007199254740992","9007199254740993","18446744073709551615"]) {
    const transfer=directTransfer(list,safe,chain);
    const payment=await review({...input,...transfer});
    const single=await review({...input,chain,right:transfer.right,version:"3"});
    assert.equal(payment.chainId,chain);
    assert.equal(payment.candidate.hash,single.candidate.hash);
    assert.equal(payment.candidate.hashConfirmed,false);
    assert.equal(payment.candidate.severity,"blind");
    assert.deepEqual(payment.changes,[]);
    hashes.add(payment.candidate.hash);
  }
  assert.equal(hashes.size,4);
  for (const chain of ["0",outside,'"1"']) {
    await assert.rejects(review({...input,...directTransfer(list,safe,chain)}), /chain ID|payment list/);
  }
  const noClaim = JSON.parse(safe);
  delete noClaim.safeTxHash;
  const right = JSON.stringify(noClaim);
  const exact = await review({...input,right,version:"3",chain:"18446744073709551615"});
  assert.notEqual(exact.candidate.hash,report.candidate.hash);
  await assert.rejects(review({...input, right}));
  assert.equal(fetch.mock.callCount(),2);
  for (const call of fetch.mock.calls) {
    assert.deepEqual(call.arguments,[base+"/reviewer.wasm",{credentials:"omit",redirect:"error"}]);
  }
});
